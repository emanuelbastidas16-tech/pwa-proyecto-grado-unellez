window.AppUtils = {
  MIN_PROPUESTAS_OBLIGATORIAS: 3,

  crearBorradoresIniciales(cantidad = 3) {
    return Array.from({ length: Math.max(1, cantidad) }, () => ({
      titulo: '',
      descripcion: ''
    }));
  },

  isoToDatetimeLocal(fechaIso) {
    if (!fechaIso) return '';
    const d = new Date(fechaIso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  ordenarPropuestasCronologicamente(lista = []) {
    return [...lista].sort((a, b) => {
      const tiempoA = a?.creado_en ? new Date(a.creado_en).getTime() : 0;
      const tiempoB = b?.creado_en ? new Date(b.creado_en).getTime() : 0;
      if (!Number.isNaN(tiempoA) && !Number.isNaN(tiempoB) && tiempoA !== tiempoB) {
        return tiempoA - tiempoB;
      }
      return (Number(a?.id) || 0) - (Number(b?.id) || 0);
    });
  },

  construirMapaNumeracionPorEstudiante(todasPropuestas = []) {
    const agrupadas = new Map();
    for (const prop of todasPropuestas) {
      if (!agrupadas.has(prop.estudiante_id)) {
        agrupadas.set(prop.estudiante_id, []);
      }
      agrupadas.get(prop.estudiante_id).push(prop);
    }

    const mapaNumero = new Map();
    for (const [estudianteId, lista] of agrupadas.entries()) {
      const ordenadas = window.AppUtils.ordenarPropuestasCronologicamente(lista);
      const principales = ordenadas.filter(p => !p.propuesta_padre_id);
      const derivadas = ordenadas.filter(p => Boolean(p.propuesta_padre_id));

      const etiquetaPorId = new Map();
      principales.forEach((p, idx) => {
        const num = String(idx + 1);
        etiquetaPorId.set(p.id, num);
        mapaNumero.set(p.id, num);
      });

      const contadorHijosPorPadre = new Map();
      const hijosPorPadre = new Map();

      for (const h of derivadas) {
        const padreId = h.propuesta_padre_id;
        const baseEtiqueta = etiquetaPorId.get(padreId);
        const siguienteIdx = (contadorHijosPorPadre.get(padreId) || 0) + 1;
        contadorHijosPorPadre.set(padreId, siguienteIdx);

        const etiquetaHija = baseEtiqueta
          ? `${baseEtiqueta}.${siguienteIdx}`
          : `${principales.length + siguienteIdx}`;

        etiquetaPorId.set(h.id, etiquetaHija);
        mapaNumero.set(h.id, etiquetaHija);

        if (!hijosPorPadre.has(padreId)) {
          hijosPorPadre.set(padreId, { padreId, items: [] });
        }
        hijosPorPadre.get(padreId).items.push({
          ...h,
          numero_propuesta: etiquetaHija,
          es_propuesta_modificada: true
        });
      }

      const listaOrdenadaConDerivadas = [];
      const padresInsertados = new Set();

      for (const p of principales) {
        padresInsertados.add(p.id);
        listaOrdenadaConDerivadas.push({
          ...p,
          numero_propuesta: etiquetaPorId.get(p.id),
          es_propuesta_modificada: false
        });
        const bloqueHijos = hijosPorPadre.get(p.id);
        if (bloqueHijos) {
          listaOrdenadaConDerivadas.push(...bloqueHijos.items);
        }
      }

      for (const [padreId, bloqueHijos] of hijosPorPadre.entries()) {
        if (!padresInsertados.has(padreId)) {
          listaOrdenadaConDerivadas.push(...bloqueHijos.items);
        }
      }

      agrupadas.set(estudianteId, listaOrdenadaConDerivadas);
    }

    return { mapaNumero, agrupadas };
  },

  generarTokenSeccion() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    }
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  },

  construirEnlaceSeccion(token) {
    const urlBase = `${window.location.origin}${window.location.pathname}`;
    return `${urlBase}?token=${encodeURIComponent(token)}`;
  },

  construirUrlApiWhatsapp(seccion) {
    const enlace = window.AppUtils.construirEnlaceSeccion(seccion.token_acceso);
    const mensaje =
      `Hola, este es el enlace oficial de inscripción para la sección ${seccion.codigo_seccion} ` +
      `en el Sistema de Propuestas de Grado - UNELLEZ:\n${enlace}`;
    return `https://api.whatsapp.com/send?text=${encodeURIComponent(mensaje)}`;
  },

  formatearFecha(fechaIso) {
    if (!fechaIso) return '';
    const d = new Date(fechaIso);
    if (Number.isNaN(d.getTime())) return fechaIso;
    return d.toLocaleString('es-VE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  },

  textoCargo(cargo) {
    const mapa = {
      jefe_programa: 'Jefe de Programa',
      jefe_subprograma: 'Jefe de Subprograma',
      docente_proyecto_grado: 'Docente de Proyecto de Grado',
      comision_jurado: 'Miembro de Comisión / Jurado',
      docente_trabajo_grado: 'Docente de Trabajo de Grado'
    };
    return mapa[cargo] || cargo;
  },

  textoEstatus(estatus) {
    const mapa = {
      pendiente: 'Pendiente de revisión',
      aprobado: 'Aprobada',
      aprobado_con_modificacion: 'Aprobada con modificación',
      rechazado: 'Rechazada'
    };
    return mapa[estatus] || estatus || 'Pendiente';
  },

  claseBadgeEstatus(estatus) {
    if (estatus === 'aprobado') return 'badge-aprobado';
    if (estatus === 'aprobado_con_modificacion') return 'badge-modificacion';
    if (estatus === 'rechazado') return 'badge-rechazado';
    return 'badge-pendiente';
  },

  textoEtapa(etapa) {
    const mapa = {
      primer_filtro: 'Primer filtro (Docente de sección)',
      segundo_filtro: 'Segundo filtro (Comisión / Jurado)',
      defensa_presencial: 'Defensa presencial',
      finalizado: 'Evaluación de comisión finalizada'
    };
    return mapa[etapa] || etapa || 'Primer filtro';
  }
};