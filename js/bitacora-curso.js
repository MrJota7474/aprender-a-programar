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

  const variantes = {
    'python:hola-python': {
      texto: 'Escribe dos instrucciones que muestren tu ciudad favorita y un pasatiempo, cada uno en una línea distinta.',
      pista: 'Usa print() una vez por mensaje y pon el texto entre comillas.',
      solucion: 'print("Duitama")\nprint("Leer")',
    },
    'python:variables': {
      texto: 'Guarda una comida que te gusta en la variable comida. Luego imprime un mensaje que use esa variable. Cambia solo el valor de la variable y verifica que cambie el mensaje.',
      pista: 'Asigna el texto antes de mostrarlo. Puedes separar dos valores con una coma dentro de print().',
      solucion: 'comida = "arepa"\nprint("Mi comida favorita es", comida)',
    },
    'python:numeros': {
      texto: 'Imagina que ahorras 3000 pesos al día durante cinco días. Guarda ambas cantidades en variables e imprime el total. Prueba otro número de días.',
      pista: 'Usa el operador * para multiplicar.',
      solucion: 'ahorro_diario = 3000\ndias = 5\nprint(ahorro_diario * dias)',
    },
    'python:decisiones': {
      texto: 'Guarda la temperatura en una variable. Si es menor que 15, muestra «Lleva chaqueta»; en otro caso, muestra «Puedes salir sin chaqueta». Prueba con 14, 15 y 16.',
      pista: 'Usa if con < y deja el otro caso en else.',
      solucion: 'temperatura = 15\nif temperatura < 15:\n    print("Lleva chaqueta")\nelse:\n    print("Puedes salir sin chaqueta")',
    },
    'python:bucles': {
      texto: 'Con un bucle, muestra los puntos ganados en cada una de cinco rondas. La primera da 3 puntos y cada ronda aumenta en 3.',
      pista: 'Recorre los números del 1 al 5 y multiplica el número de ronda por 3.',
      solucion: 'for ronda in range(1, 6):\n    print(ronda * 3)',
    },
    'javascript:hola-mundo': {
      texto: 'Muestra tres mensajes en la consola: un lugar, una actividad y una pregunta. Cambia el orden sin modificar el contenido de los mensajes.',
      pista: 'Cada llamada a console.log() muestra un mensaje.',
      solucion: 'console.log("¿A dónde vamos?");\nconsole.log("Caminar");\nconsole.log("Duitama");',
    },
    'javascript:variables': {
      texto: 'Guarda tu ciudad en una constante y tu puntuación en una variable. Muestra ambos valores. Suma cinco puntos y vuelve a mostrarlos.',
      pista: 'Usa const para el dato que permanece igual y let para la puntuación.',
      solucion: 'const ciudad = "Duitama";\nlet puntos = 10;\nconsole.log(ciudad, puntos);\npuntos = puntos + 5;\nconsole.log(ciudad, puntos);',
    },
    'javascript:funciones': {
      texto: 'Crea una función que reciba un precio y una cantidad, y devuelva el total. Úsala con dos compras diferentes y muestra ambos resultados.',
      pista: 'Declara dos parámetros y usa return para devolver la multiplicación.',
      solucion: 'function total(precio, cantidad) {\n  return precio * cantidad;\n}\nconsole.log(total(3000, 2));\nconsole.log(total(4500, 3));',
    },
    'sql:hola-sql': {
      texto: 'Muestra solo el nombre y el precio de cada producto. Después invierte el orden de las columnas y ejecuta de nuevo para comparar.',
      pista: 'Escribe las dos columnas entre SELECT y FROM, separadas por una coma.',
      solucion: 'SELECT nombre, precio FROM productos;',
    },
  };

  // Reutiliza el motor y el contexto del paso, con un borrador separado del ejercicio original.
  function prepararReto(ruta, leccion) {
    const base = leccion.pasos[leccion.pasos.length - 1];
    if (!base) return null;
    const clave = ruta.id + ':' + leccion.id;
    const variante = variantes[clave];
    const pruebas = variante ? [] : (base.pruebas || []);
    const texto = variante
      ? [variante.texto, 'Ejecuta tu código y comprueba el resultado con un valor distinto.']
      : [
        'Resuelve el ejercicio sin mirar tu código anterior. Después, cambia una entrada o agrega un caso que no hayas probado.',
        ...(Array.isArray(base.texto) ? base.texto : [base.texto]).filter(parrafo => typeof parrafo === 'string'),
        'Explica con tus palabras qué cambió en el resultado antes de dar el reto por dominado.',
      ];
    const paso = {
      ...base,
      titulo: 'Reto sin ayuda · ' + leccion.titulo,
      texto, pruebas,
      codigo: variante ? '' : base.codigo,
      pistas: variante ? [variante.pista] : (base.pistas || []),
      solucion: variante?.solucion || base.solucion || '',
    };
    return { clave: 'aprender-a-programar:bitacora-intento:v1:' + clave, paso };
  }

  globalThis.BitacoraCurso = Object.freeze({ prefijo, publicar, leer, leerTodos, prepararReto });
})();
