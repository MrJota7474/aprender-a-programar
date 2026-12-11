/* Guarda los apuntes breves en el mismo navegador que el progreso del curso. */
(() => {
  'use strict';

  const prefijo = 'aprender-a-programar:bitacora:v1:';
  const idValido = (id) => typeof id === 'string' && /^[a-z0-9-]{1,70}$/.test(id);
  const lenguajes = { javascript: 'javascript', python: 'python', sql: 'sql', web: 'html', html: 'html', css: 'css' };

  function abreviar(texto, limite) {
    if (texto.length <= limite) return texto;
    const corte = texto.slice(0, limite).lastIndexOf(' ');
    return texto.slice(0, corte > 0 ? corte : limite).trimEnd() + '…';
  }

  function ideaDelPaso(paso) {
    if (typeof paso.resumen === 'string' && paso.resumen.trim()) {
      return abreviar(paso.resumen.trim(), 300);
    }

    const parrafos = (Array.isArray(paso.texto) ? paso.texto : [paso.texto])
      .filter((linea) => typeof linea === 'string')
      .map((linea) => linea.trim())
      .filter((linea) => linea.length >= 25 && !/[:：]$/.test(linea));
    const concepto = parrafos.find((linea) => /^(?:\*\*)?(?:un[ao]? |l[ao]s? |en |con |cuando |si |para )/i.test(linea)
      && !/^(?:en este paso|para (moverte|hacer este ejercicio))/i.test(linea));
    const explicacion = parrafos.find((linea) => !/^(mira|lee|presiona|pulsa|ejecuta|ahora|reto|escribe|prueba|tu misión)\b/i.test(linea));
    return abreviar(concepto || explicacion || parrafos[0] || '', 265);
  }

  function ejemploDelPaso(ruta, paso) {
    const lang = lenguajes[paso.motor || ruta.motor];
    if (!lang || typeof paso.codigo !== 'string') return null;
    const lineas = paso.codigo.trim().split(/\r?\n/);
    if (lineas.length > 12 || paso.codigo.length > 620 || /\bTODO\b|\bcompleta aquí\b/i.test(paso.codigo)) return null;
    if (!lineas.some((linea) => linea.trim() && !/^\s*(\/\/|#|--)/.test(linea))) return null;
    return { lang, codigo: lineas.join('\n') };
  }

  function preparar(ruta, leccion, progreso, clavePaso) {
    if (!idValido(ruta.id) || !idValido(leccion.id)) return null;
    const hechos = leccion.pasos.filter((paso) => idValido(paso.id)
      && progreso.completados[clavePaso(ruta.id, leccion.id, paso.id)] === true);
    if (!hechos.length) return null;
    return {
      ruta: ruta.id,
      nombreRuta: ruta.titulo,
      leccion: leccion.id,
      titulo: leccion.titulo,
      orden: ruta.lecciones.indexOf(leccion),
      total: leccion.pasos.length,
      pasos: hechos.map((paso) => ({ id: paso.id, titulo: paso.titulo, idea: ideaDelPaso(paso) })),
      ejemplo: hechos.map((paso) => ejemploDelPaso(ruta, paso)).find(Boolean) || null,
    };
  }

  function publicar(almacen, ruta, leccion, progreso, clavePaso) {
    const nueva = preparar(ruta, leccion, progreso, clavePaso);
    if (!nueva) return;
    const clave = prefijo + nueva.ruta + ':' + nueva.leccion;
    try {
      const previo = almacen.getItem(clave);
      const anterior = leer(clave, previo);
      const pasos = new Map((anterior?.pasos || []).map((paso) => [paso.id, paso]));
      for (const paso of nueva.pasos) pasos.set(paso.id, paso);
      nueva.pasos = [...pasos.values()];
      nueva.total = Math.max(nueva.pasos.length, nueva.total);
      nueva.ejemplo ||= anterior?.ejemplo || null;

      const valor = JSON.stringify(nueva);
      if (valor !== previo) almacen.setItem(clave, valor);
    } catch {
      // La lección sigue funcionando aunque el navegador bloquee este guardado.
    }
  }

  function leer(clave, valor) {
    if (typeof clave !== 'string' || !clave.startsWith(prefijo) || !valor) return null;
    try {
      const dato = JSON.parse(valor);
      if (!idValido(dato.ruta) || !idValido(dato.leccion) || clave !== prefijo + dato.ruta + ':' + dato.leccion
        || typeof dato.nombreRuta !== 'string' || typeof dato.titulo !== 'string'
        || !Number.isInteger(dato.total) || dato.total < 1 || !Array.isArray(dato.pasos)) return null;
      const vistos = new Set();
      const pasos = dato.pasos.filter((paso) => {
        if (!idValido(paso?.id) || vistos.has(paso.id) || typeof paso.titulo !== 'string' || typeof paso.idea !== 'string') return false;
        vistos.add(paso.id);
        return true;
      }).slice(0, 100).map((paso) => ({ id: paso.id, titulo: paso.titulo.slice(0, 140), idea: paso.idea.slice(0, 400) }));
      if (!pasos.length) return null;
      const ejemplo = dato.ejemplo;
      return {
        ruta: dato.ruta, nombreRuta: dato.nombreRuta.slice(0, 80), leccion: dato.leccion,
        titulo: dato.titulo.slice(0, 120),
        orden: Number.isInteger(dato.orden) && dato.orden >= 0 ? Math.min(9999, dato.orden) : 9999,
        total: Math.max(pasos.length, Math.min(100, dato.total)),
        pasos,
        ejemplo: ejemplo && Object.values(lenguajes).includes(ejemplo.lang) && typeof ejemplo.codigo === 'string'
          ? { lang: ejemplo.lang, codigo: ejemplo.codigo.slice(0, 620) } : null,
      };
    } catch {
      return null;
    }
  }

  function leerTodos(almacen) {
    const notas = [];
    try {
      for (let i = 0; i < almacen.length; i++) {
        const clave = almacen.key(i);
        if (!clave?.startsWith(prefijo)) continue;
        const dato = leer(clave, almacen.getItem(clave));
        if (dato) notas.push(dato);
      }
    } catch {
      return notas;
    }
    return notas;
  }

  globalThis.BitacoraCurso = Object.freeze({ prefijo, publicar, leer, leerTodos });
})();
