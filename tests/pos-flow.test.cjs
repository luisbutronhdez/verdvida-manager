// Prueba funcional aislada: DOM y Supabase simulados. No realiza peticiones externas.
// Ejecutar desde el repositorio: node tests/pos-flow.test.cjs
const fs=require('fs'),vm=require('vm'),assert=require('assert'),crypto=require('crypto');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8'),script=html.match(/<script[^>]*>([\s\S]*?)<\/script>\s*<\/body>/)[1];
const i=html.indexOf('const DEFAULT_CATALOG=')+'const DEFAULT_CATALOG='.length,catalog=JSON.parse(html.slice(i,html.indexOf('];',i)+1));
const rows=[],posts=[],calls=[],alerts=[],confirms=[],shots={},passes=[],store=new Map(),inputs={},handlers={};let mode='',failRead=false,confirmResult=true;
const app={innerHTML:'',addEventListener(n,f){handlers[n]=f},appendChild(){}},empty={remove(){},classList:{remove(){},add(){},toggle(){}},style:{},focus(){},setSelectionRange(){}};
store.set('verdvida_v19_auth_session',JSON.stringify({userId:'00000000-0000-4000-8000-000000000001',email:'caja@ejemplo.test',refreshToken:'demo'}));
function context(){
 const c={console,Date,Intl,URL,Blob,JSON,Math,structuredClone,crypto:crypto.webcrypto,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},navigator:{},window:{addEventListener(){},location:{origin:'http://localhost'}},location:{},document:{getElementById:id=>id==='app'?app:inputs[id]||null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:empty,visibilityState:'visible'},setInterval(){},setTimeout,clearTimeout,alert:x=>alerts.push(x),confirm:x=>{confirms.push(x);return confirmResult},fetch:async (url,opts={})=>{
 const u=new URL(url),p=u.pathname,method=opts.method||'GET';let out,status=200;calls.push([method,p,u.searchParams.get('id')]);
 if(p.includes('/auth/v1/token'))out={access_token:'demo',refresh_token:'demo',user:{id:'00000000-0000-4000-8000-000000000001',email:'caja@ejemplo.test'}};
 else if(p.includes('vd_access_verify'))out={name:'Caja de prueba'};
 else if(p.includes('verdvida_catalogs'))out=[{revision:1,payload:{products:catalog}}];
 else if(p.includes('verdvida_sales')){
  if(method==='POST'){
   const row=JSON.parse(opts.body);posts.push(row);if(mode==='before'){mode='';failRead=true;throw Error('Falló antes de guardar');}
   if(rows.some(r=>r.id===row.id)){status=409;out={message:'duplicate key'};}
   else {rows.push(row);out=[row];}
   if(mode==='after'){mode='';failRead=true;throw Error('Respuesta perdida después de guardar');}
   if(mode==='after-readable'){mode='';throw Error('Respuesta perdida después de guardar');}
  }else {if(failRead&&u.searchParams.has('id'))throw Error('Lectura no disponible');out=u.searchParams.has('id')?rows.filter(r=>'eq.'+r.id===u.searchParams.get('id')):rows;}
 }
 return {ok:status===200,status,text:async()=>JSON.stringify(out),json:async()=>out};
 }};
 c.window.window=c.window;c.window.crypto=c.crypto;c.globalThis=c;vm.createContext(c);
 const altered=script.replace('cloudAutoInit();render()})();','globalThis.test={init:cloudAutoInit,render,get:()=>({data,cart,received,view,saleSuccess,cloudReady,catalogReady,role,query,pendingSale}),search:(q)=>{query=q;render()},receipt:receiptMarkup,expected:cashExpected,reloadCatalog:catalogRefresh,replaceTicket:()=>{openTicket=(kind,record)=>{globalThis.latestTicket=receiptMarkup(kind,record)}}};render()})();');
 vm.runInContext(altered,c);return c;
}
let c=context();
const pause=()=>new Promise(r=>setTimeout(r,50));
function cl(dataset){handlers.click({target:{closest:()=>({dataset})}})}
function act(action){cl({action})}
function field(id,value){inputs[id]={value:String(value),...empty}}
function check(condition,msg){assert(condition,msg);passes.push(msg);console.log('PASS',msg)}
const snap=n=>shots[n]=app.innerHTML;
async function signIn(){await c.test.init();for(const digit of '1234')cl({pinKey:digit});await pause();check(c.test.get().role==='cashier','Acceso PIN');c.test.replaceTicket();}
function start(id){act('newSale');cl({view:'venta'});cl({product:id});}
function pay(method,amount){cl({view:'cobro'});if(method!=='Efectivo')cl({payment:method});else cl({cash:String(amount)});}
(async()=>{
 await signIn();field('responsableTurno','Caja de prueba');field('opening',500);act('open');check(c.test.get().view==='venta','Apertura conduce directamente a ventas');snap('ventas');
 check(!app.innerHTML.includes('data-view="cobro" class="')&&app.innerHTML.includes('<details class="vd-order-details"'),'Sin pestaña Cobro duplicada y datos del pedido plegados');
 c.test.search('clasicos chilaquiles');check(app.innerHTML.includes('data-product="VD-005"'),'Búsqueda por palabras sin acentos y en distinto orden');cl({product:'VD-005'});act('addConfigured');check(alerts.at(-1).includes('obligatorias'),'Modificador obligatorio preservado');cl({mod:'0:0'});act('addConfigured');
 c.test.search('jugo verdvida');check(app.innerHTML.includes('data-product="VD-046"'),'Búsqueda entre categorías');cl({product:'VD-046'});cl({variant:'0'});act('addConfigured');
 check(c.test.get().cart.length===2,'Carrito de dos productos');snap('pedido');pay('Efectivo',100);check(app.innerHTML.includes('Faltan $5.00'),'Faltante de efectivo $5');check(/data-action="complete" disabled/.test(app.innerHTML),'Botón de cobro deshabilitado si no alcanza');act('complete');await pause();check(rows.length===0,'No hay venta insuficiente');cl({cash:'200'});check(app.innerHTML.includes('$95.00'),'Cambio $95');snap('cobro');act('complete');act('complete');await pause();check(rows.length===1&&posts.length===1,'Doble toque registra solo una venta');check(c.test.get().saleSuccess.total===105&&app.innerHTML.includes('Cambio'),'Confirmación muestra cambio');snap('confirmacion');act('successTicket');check(c.latestTicket.includes('$95.00'),'Ticket muestra cambio exacto');
 start('VD-020');cl({product:'VD-020'});check(c.test.get().cart[0].qty===2&&c.test.get().cart[0].unit===35,'Producto sencillo directo + cantidad');cl({dec:'0'});check(c.test.get().cart[0].qty===1,'Disminuir cantidad');pay('Tarjeta');confirmResult=false;act('complete');await pause();check(rows.length===1,'Tarjeta no se registra si no se verificó pago');confirmResult=true;act('complete');await pause();check(rows.at(-1).payload.pay==='Tarjeta'&&rows.at(-1).payload.total===35,'Tarjeta $35 registrada (solo registro)'); 
 start('VD-041');pay('Transferencia');act('complete');await pause();check(rows.at(-1).payload.pay==='Transferencia'&&rows.at(-1).payload.total===30,'Transferencia $30 registrada (solo registro)');
 start('VD-029');pay('Efectivo',25);mode='after-readable';act('complete');await pause();check(rows.length===4&&c.test.get().saleSuccess.total===25,'POST recibido pero respuesta perdida: verificado por folio sin duplicar');
 start('VD-044');pay('Efectivo',50);mode='after';act('complete');await pause();let pending=c.test.get().pendingSale;check(pending&&rows.length===5&&store.has('verdvida_v22_pending_sale'),'Respuesta y verificación perdidas: cobro persistido como pendiente');const pendingId=pending.sale.id;cl({view:'venta'});cl({product:'VD-020'});check(c.test.get().view==='cobro'&&c.test.get().cart.length===1,'Pedido bloqueado hasta resolver pendiente');snap('pendiente');
 failRead=false;c=context();await signIn();check(c.test.get().pendingSale.sale.id===pendingId&&c.test.get().view==='cobro','Recuperación del folio después de reiniciar el contexto');act('retryPending');await pause();check(rows.length===5&&posts.filter(r=>r.id===pendingId).length===1&&!c.test.get().pendingSale,'Verificación después de reiniciar no duplica POST ni venta');check(c.test.get().catalogReady,'Catálogo recuperado automáticamente después del reinicio');
 start('VD-029');pay('Efectivo',25);mode='before';act('complete');await pause();const p2=c.test.get().pendingSale.sale.id;check(rows.length===5&&store.has('verdvida_v22_pending_sale'),'Fallo antes de guardar conserva folio');failRead=false;act('retryPending');await pause();check(rows.length===6&&posts.filter(r=>r.id===p2).length===2&&rows.filter(r=>r.id===p2).length===1,'Reintento de fallo previo usa mismo folio y guarda solo una venta');
 act('newSale');cl({product:'VD-020'});cl({view:'caja'});field('counted',684);act('close');check(alerts.at(-1).includes('Termina o vacía')&&!c.test.get().data.shifts[0].closed,'Bloquea cierre de turno con pedido sin cobrar');cl({view:'venta'});act('clear');cl({view:'caja'});field('gastoConcepto','Insumos pagados por transferencia');field('gastoImporte',25);field('gastoPago','externo');act('registrarGasto');check(app.innerHTML.includes('Insumos pagados por transferencia')&&app.innerHTML.includes('Total de gastos</b><b>$25.00'),'Gasto externo visible en listado y total');let sh=c.test.get().data.shifts[0];check(c.test.expected(sh)===684,'Gasto externo no resta efectivo esperado: $684');field('gastoConcepto','Insumo en efectivo');field('gastoImporte',20);field('gastoPago','caja');act('registrarGasto');check(c.test.expected(sh)===664&&app.innerHTML.includes('Total de gastos</b><b>$45.00'),'Gasto caja resta $20 y total incluye ambos $45');snap('caja');
 field('counted',664);act('close');check(c.test.get().data.shifts[0].difference===0,'Corte $664 esperado y contado, diferencia $0');check(c.latestTicket.includes('Gastos fuera de caja')&&c.latestTicket.includes('$25.00'),'Ticket corte separa gastos externos');act('lastLocalTicket');check(c.latestTicket.includes('Folio #'),'Reimpresión disponible');
 if(process.argv.includes('--evidence')){ fs.writeFileSync('v22_results.json',JSON.stringify({passed:passes,rows:rows.map(r=>r.payload),posts:posts.length,alerts,shift:c.test.get().data.shifts[0],movements:c.test.get().data.movements},null,2));fs.writeFileSync('v22_views.json',JSON.stringify(shots));}console.log('TOTAL',passes.length);
})().catch(e=>{console.error(e.stack);console.log('STATE',JSON.stringify(c.test.get()).slice(0,500),alerts.slice(-4));process.exitCode=1})
