// Capturas del simulador en máquinas sin GPU, por tandas cortas para no acaparar el turno de navegador. Reanudable: salta lo ya guardado.
// PORT=8240 CARRIL_DATOS=... node entrenar/captura_lotes.cjs <semilla> <total por semilla> <segundos de tanda> [consulta extra]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const [,,sem='7',total='200',seg='200',extra='']=process.argv, raiz=process.env.CARRIL_DATOS, grupo=process.env.GRUPO||'entreno';
const HORAS=['mediodia','tarde','mediodia','anochecer'], ENTRENO=[7,11,23,41,53,67,83,91], PRUEBA=[127,151,173];
(async()=>{
  const lista=grupo==='entreno'?ENTRENO:PRUEBA, j=lista.indexOf(+sem);if(j<0)throw Error('semilla ajena al grupo '+grupo);
  const d=path.join(raiz,'sim',grupo,sem);fs.mkdirSync(d,{recursive:true});
  const n=i=>path.join(d,String(i).padStart(5,'0')), porHora={};
  for(let i=0;i<+total;i++)if(!fs.existsSync(n(i)+'.json'))(porHora[HORAS[(i+j)%4]]??=[]).push(i);
  const horas=Object.keys(porHora).sort((a,b)=>porHora[b].length-porHora[a].length);if(!horas.length){console.log('completa',sem);return}
  const hora=horas[0], fin=Date.now()+seg*1000;
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try{
    const p=await b.newPage({viewport:{width:640,height:360}});p.on('pageerror',e=>console.log('PE',e.message.slice(0,200)));
    const t0=Date.now();
    await p.goto(`http://localhost:${process.env.PORT||8240}/index.html?paso&gl&simple&sombras=512&hierba=0&hora=${hora}&dpr=1&ms=0&calidad=baja&semilla=${sem}&trafico=18${extra}`,{timeout:180000});
    await p.waitForFunction('window.sim?.listo',null,{timeout:240000});
    await p.evaluate("(async()=>{window.capturar=(await import('/entrenar/captura.js')).foto})()");
    const [real,err]=await p.evaluate('[sim.cielo.hora,sim.errores]');if(real!==hora||err.length)throw Error(`hora ${real} ${err.slice(0,2)}`);
    console.log('listo',sem,hora,((Date.now()-t0)/1000).toFixed(0)+' s');
    let k=0;const t1=Date.now();
    for(const i of porHora[hora]){
      if(Date.now()>fin)break;
      const m=await p.evaluate(i=>capturar(i),i);if(m.hora!==hora||m.semilla!==+sem||m.indice!==i)throw Error('captura cambiada');
      const jpg=Buffer.from(m.jpg,'base64');delete m.jpg;m.motor='gl-software';m.version=process.env.VERSION_SIM||'red-carril';
      fs.writeFileSync(n(i)+'.jpg',jpg);fs.writeFileSync(n(i)+'.tmp',JSON.stringify(m));fs.renameSync(n(i)+'.tmp',n(i)+'.json');k++;
    }
    console.log('tanda',sem,hora,k,'imágenes',(k/((Date.now()-t1)/1000)).toFixed(2)+'/s');
  }finally{await b.close()}
})().catch(e=>{console.log('ERR',e.message.slice(0,300));process.exit(1)});
