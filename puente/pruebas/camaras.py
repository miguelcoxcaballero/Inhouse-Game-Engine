"""Comprueba 64 lecturas asíncronas en un WebGL 2 real, sin Android ni red."""
import argparse
import os
from pathlib import Path

ENSAYO = r"""
async ({codigo, cantidad}) => {
  const blob = URL.createObjectURL(new Blob([codigo], {type:'text/javascript'}));
  const {coordinarCamaras} = await import(blob);
  URL.revokeObjectURL(blob);
  const c = document.createElement('canvas');
  c.width=640; c.height=360;
  document.body.appendChild(c);
  const gl=c.getContext('webgl2',{antialias:false});
  if (!gl) throw Error('Se necesita WebGL 2');
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  const n=ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
  const sim={
    render:{backend:{gl}},grafica:{n},listo:true,auto:false,
    pue:{est:{activo:false}},movil:{on:true,dir:{activo:true,gps:true}}
  };
  const total = c.width*c.height*4;
  const orden=[], errores=[];
  let emitidas=0,proximo,turno;
  function capturar(){
    if (emitidas>=cantidad) return;
    const indice=emitidas++;
    const color=[indice*19%256,(indice+1)*31%256,indice%2===0 ? 240 : 12,255];
    gl.clearColor(...color.map(v=>v/255));
    gl.clear(gl.COLOR_BUFFER_BIT);
    const pbo=gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER,total,gl.STREAM_READ);
    gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
    const marca=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    gl.flush();
    function probar(){
      const estado=gl.clientWaitSync(marca,0,0);
      if(estado===gl.TIMEOUT_EXPIRED) {requestAnimationFrame(probar);return;}
      if(estado===gl.WAIT_FAILED) {errores.push('Falló la lectura');return;}
      const bytes=new Uint8Array(total);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,bytes);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      gl.deleteBuffer(pbo);gl.deleteSync(marca);
      for(let j=0;j<total;j++) {
        if(bytes[j]!==color[j%4]) {errores.push('Píxel incorrecto');break;}
      }
      orden.push(indice);
    }
    requestAnimationFrame(probar);
  }
  turno=coordinarCamaras(sim,capturar);
  if (!turno) throw Error('El ensayo requiere WebGL por software. Motor detectado '+n);
  const inicio=performance.now();
  await new Promise((ok,fallo)=>{
    function animar(){
      if(orden.length===cantidad || errores.length) {ok();return;}
      if(performance.now()-inicio>90000) {fallo(Error('Tiempo agotado'));return;}
      proximo=requestAnimationFrame(animar);
      turno();
    }
    animar();
  }).finally(()=>{ cancelAnimationFrame(proximo); turno.cerrar(); });
  if(gl.getError()!==gl.NO_ERROR) errores.push('Error en WebGL');
  if(orden.some((v,i)=>v!==i)) errores.push('Lectura fuera de orden');
  return {motor:n,emitidas,recibidas:orden.length,bytes:total*orden.length,errores};
}
"""


def comprobar(mesa):
    from playwright.sync_api import sync_playwright
    fuente = Path(__file__).resolve().parents[1] / "directo" / "camaras.mjs"
    codigo = fuente.read_text(encoding="utf-8")
    opciones = ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
    entorno = os.environ.copy()
    if mesa:
        opciones = ["--enable-gpu", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=gl-egl"]
        entorno.update(EGL_PLATFORM="surfaceless", LIBGL_ALWAYS_SOFTWARE="true",
                       GALLIUM_DRIVER="llvmpipe", LP_NUM_THREADS="3")
    with sync_playwright() as pw:
        navegador = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"),
                                       args=opciones, headless=True, env=entorno)
        try:
            pagina = navegador.new_page(offline=True)
            errores = []
            pagina.on("pageerror", lambda e: errores.append(str(e)))
            datos = pagina.evaluate(ENSAYO, {"codigo": codigo, "cantidad": 64})
            print(datos)
            assert not errores and not datos["errores"], errores
            assert datos["emitidas"] == datos["recibidas"] == 64
            assert datos["bytes"] == 64 * 640 * 360 * 4
        finally:
            navegador.close()


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--mesa", action="store_true", help="Usar llvmpipe en Linux")
    comprobar(cli.parse_args().mesa)
