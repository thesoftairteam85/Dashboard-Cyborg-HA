"""Prova della serratura su un Home Assistant vero e vuoto (porta 8199).

Non gira nella CI: serve un ambiente con `homeassistant` installato e il
componente in custom_components. Fasi: 1 = primo avvio, 2 = dopo un riavvio,
3 = con OPEN_FOR a 5 secondi, 4 = con le funzioni interne rese irraggiungibili.
"""
import asyncio, json, sys, aiohttp, urllib.parse, pickle, os
B='http://127.0.0.1:8199'; CID=B+'/'
N=[0,0]
def ok(n,c,x=''):
    N[0 if c else 1]+=1; print(('  ok   ' if c else '  FAIL ')+n+(f'  -> {x}' if x and not c else ''))
class WS:
    async def open(s,sess,tok):
        s.w=await sess.ws_connect(B+'/api/websocket'); await s.w.receive_json(); await s.w.send_json({'type':'auth','access_token':tok}); r=await s.w.receive_json(); s.i=0; s.ev=[]; return r['type']
    async def cmd(s,**k):
        s.i+=1; await s.w.send_json({'id':s.i,**k})
        while True:
            m=await asyncio.wait_for(s.w.receive_json(),8)
            if m.get('type')=='event': s.ev.append(m['event']); continue
            if m['id']==s.i: return m
    async def svc(s,name): return await s.cmd(type='call_service',domain='switch',service=name,target={'entity_id':'switch.accesso_claude'})
async def login(se,u,p):
    f=await(await se.post(B+'/auth/login_flow',json={'client_id':CID,'handler':['homeassistant',None],'redirect_uri':CID})).json()
    r=await(await se.post(B+'/auth/login_flow/'+f['flow_id'],json={'client_id':CID,'username':u,'password':p})).json()
    if 'result' not in r: return None,r
    t=await se.post(B+'/auth/token',data={'client_id':CID,'grant_type':'authorization_code','code':r['result']}); j=await t.json()
    return j.get('access_token'),j
async def st(se,t): 
    async with se.get(B+'/api/states/switch.accesso_claude',headers={'Authorization':'Bearer '+t}) as r: return r.status,(await r.json() if r.status==200 else None)
async def main():
    async with aiohttp.ClientSession() as se:
        if sys.argv[1]=='1':
            r=await(await se.post(B+'/api/onboarding/users',json={'client_id':CID,'name':'Oscar','username':'oscar','password':'prova1234','language':'it'})).json()
            t=await(await se.post(B+'/auth/token',data={'client_id':CID,'grant_type':'authorization_code','code':r['auth_code']})).json(); T=t['access_token']
            o=WS(); print(await o.open(se,T))
            f=await(await se.post(B+'/api/config/config_entries/flow',json={'handler':'cyborg_dashboard'},headers={'Authorization':'Bearer '+T})).json(); print(f.get('type'),f.get('title'),f if 'title' not in f else '')
            ok('senza utente Claude nessun interruttore',(await st(se,T))[0]==404)
            await o.cmd(type='subscribe_events',event_type='cyborg_dashboard_serratura')
            async def mk(name,adm=True):
                u=(await o.cmd(type='config/auth/create',name=name,group_ids=['system-admin']))['result']['user']['id']
                r=await o.cmd(type='config/auth_provider/homeassistant/create',user_id=u,username=name.lower(),password='prova1234',local_only=False) if 0 else await o.cmd(type='config/auth_provider/homeassistant/create',user_id=u,username=name.lower(),password='prova1234'); assert r['success'],r; return u
            cu=await mk('Claude'); li=await mk('Lisa'); await asyncio.sleep(1)
            s,j=await st(se,T); ok('creato l\'utente, compare l\'interruttore ed e\' chiuso',s==200 and j['state']=='off',(s,j))
            a,j=await login(se,'claude','prova1234'); ok('da chiusa Claude non riesce nemmeno ad accedere',a is None,j)
            lt,_=await login(se,'lisa','prova1234'); l=WS(); await l.open(se,lt)
            r=await l.svc('turn_on'); ok('un altro amministratore non puo\' aprire',not r['success'] and 'proprietario' in r['error']['message'],r)
            r=await o.svc('turn_on'); ok('il proprietario apre',r['success'],r)
            s,j=await st(se,T); ok('acceso, con scadenza e autore',j['state']=='on' and j['attributes']['fino_a'] and j['attributes']['aperto_da']=='Oscar',j)
            a,j=await login(se,'claude','prova1234'); ok('da aperta l\'accesso riesce',a is not None,j)
            c=WS(); await c.open(se,a); K=(await c.cmd(type='auth/long_lived_access_token',client_name='mcp',lifespan=3650))['result']
            sp=(await c.cmd(type='auth/sign_path',path='/api/states/switch.accesso_claude',expires=36000))['result']['path']
            sg=lambda: se.get(B+sp)
            ok('la chiave funziona da aperta',(await st(se,K))[0]==200)
            async with sg() as r: ok('il link firmato funziona da aperta',r.status==200,r.status)
            c2=WS(); ok('WebSocket con la chiave',await c2.open(se,K)=='auth_ok')
            r=await c2.svc('turn_on'); ok('Claude non puo\' prolungarsi l\'ora',not r['success'],r)
            await c2.cmd(type='config/auth/create',name='Porta di servizio',group_ids=['system-admin'])
            r=await o.svc('turn_off'); ok('il proprietario chiude',r['success'],r); await asyncio.sleep(1)
            ok('la chiave viene rifiutata',(await st(se,K))[0]==401)
            async with se.post(B+'/api/services/switch/turn_on',json={'entity_id':'switch.accesso_claude'},headers={'Authorization':'Bearer '+K}) as r: ok('e non puo\' riaprire',r.status==401,r.status)
            m=await asyncio.wait_for(c2.w.receive(),5); ok('la connessione gia\' aperta cade',m.type in(aiohttp.WSMsgType.CLOSE,aiohttp.WSMsgType.CLOSED,aiohttp.WSMsgType.CLOSING),m)
            async with sg() as r: ok('il link firmato non vale piu\'',r.status==401,r.status)
            ok('nuova connessione rifiutata',await WS().open(se,K)=='auth_invalid')
            await o.cmd(type='ping') if 0 else await o.cmd(type='get_config')
            d=[e['data'] for e in o.ev]; print('     eventi:',json.dumps(d,ensure_ascii=False))
            ok('evento di apertura e di chiusura',[x['aperta'] for x in d]==[True,False])
            ok('avvisa se nel frattempo e\' nato un utente',d[-1]['nuovi_utenti']==['Porta di servizio'])
            r=await o.cmd(type='config/auth/update',user_id=cu,name='Rinominato'); await asyncio.sleep(.5)
            r=await o.cmd(type='config/auth/update',user_id=cu,is_active=True); await asyncio.sleep(.5)
            ok('rinominarlo e riattivarlo da un\'altra strada non lo libera',(await st(se,K))[0]==401)
            await o.svc('turn_on'); await asyncio.sleep(.3); ok('riaprendo la STESSA chiave torna a funzionare',(await st(se,K))[0]==200)
            pickle.dump((T,K,lt),open('/tmp/tok','wb'))
        elif sys.argv[1]=='2':
            T,K,lt=pickle.load(open('/tmp/tok','rb'))
            ok('dopo un riavvio con la serratura aperta: chiusa',(await st(se,K))[0]==401)
            s,j=await st(se,T); ok('Oscar entra normalmente',s==200 and j['state']=='off',(s,j))
            o=WS(); await o.open(se,T); await o.svc('turn_on'); ok('e la chiave e\' sopravvissuta al riavvio',(await st(se,K))[0]==200)
            es=await(await se.get(B+'/api/config/config_entries/entry?domain=cyborg_dashboard',headers={'Authorization':'Bearer '+T})).json()
            await o.cmd(type='config_entries/disable',entry_id=es[0]['entry_id'],disabled_by='user'); await asyncio.sleep(1); ok('disattivando Cyborg si chiude',(await st(se,K))[0]==401)
            await o.cmd(type='config_entries/disable',entry_id=es[0]['entry_id'],disabled_by=None); await asyncio.sleep(1)
            r=await o.svc('turn_on'); ok('e riattivandolo l\'interruttore torna',r['success'] and (await st(se,K))[0]==200,r)
        elif sys.argv[1]=='3':
            T,K,lt=pickle.load(open('/tmp/tok','rb')); o=WS(); await o.open(se,T); await o.cmd(type='subscribe_events',event_type='cyborg_dashboard_serratura'); await o.svc('turn_on'); ok('aperta',(await st(se,K))[0]==200); await asyncio.sleep(7); ok('scaduto il tempo si chiude da sola',(await st(se,K))[0]==401); await o.cmd(type='get_config'); print('     ',o.ev[-1]['data'])
        elif sys.argv[1]=='4':
            T,K,lt=pickle.load(open('/tmp/tok','rb')); ok('se le funzioni interne spariscono resta chiusa',(await st(se,K))[0]==401); s,j=await st(se,T); print('     stato',s,j and j['state']); o=WS(); await o.open(se,T); r=await o.svc('turn_on'); await asyncio.sleep(.3); ok('e non si apre',(await st(se,K))[0]==401,r)
    print(N[0],'ok',N[1],'falliti')
asyncio.run(main())
