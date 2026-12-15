window.ModuloEstudiante = {
  data() {
    return {
      propuestasEstudiante: [],
      conteoVotosModificacionPorPropuesta: {},
      cargandoPropuestas: false,
      guardandoPropuesta: false,
      enviandoPropuestaDefensaId: null,
      avanzandoDefensa: false,
      errorPropuesta: '',
      mensajePropuestaOk: '',
      propuestaModificadaAbiertaId: null,
      borradorPropuestaModificada: {
        titulo: '',
        descripcion: ''
      },
      guardandoPropuestaModificada: false,
      borradoresPropuestas: window.AppUtils && typeof window.AppUtils.crearBorradoresIniciales === 'function'
        ? window.AppUtils.crearBorradoresIniciales()
        : Array.from({ length: 3 }, () => ({ titulo: '', descripcion: '' }))
    };
  },

  computed: {
    minPropuestasObligatorias() {
      return window.AppUtils?.MIN_PROPUESTAS_OBLIGATORIAS || 3;
    },
    fechaLimiteEfectivaSeccion() {
      const sec = this.perfilEstudiante?.secciones;
      if (!sec) return null;
      return sec.fecha_prorroga || sec.fecha_limite || null;
    },
    entregaSeriaADestiempo() {
      if (!this.fechaLimiteEfectivaSeccion) return false;
      const limite = new Date(this.fechaLimiteEfectivaSeccion);
      if (Number.isNaN(limite.getTime())) return false;
      return new Date() > limite;
    },
    propuestasPrincipalesEstudiante() {
      return this.propuestasEstudiante.filter(p => !p.propuesta_padre_id);
    },
    propuestasNoRechazadasEstudiante() {
      return this.propuestasPrincipalesEstudiante.filter(p => p.estatus !== 'rechazado');
    },
    propuestasAprobadasComisionEstudiante() {
      return this.propuestasEstudiante.filter(p => {
        if (p.etapa_actual === 'defensa_presencial') return false;
        if (p.estatus === 'aprobado') return true;
        if (p.estatus === 'aprobado_con_modificacion') {
          const yaTieneModificada = this.propuestasEstudiante.some(
            hija => Number(hija.propuesta_padre_id) === Number(p.id)
          );
          return !yaTieneModificada;
        }
        return false;
      });
    },
    propuestasEnDefensaEstudiante() {
      return this.propuestasEstudiante.filter(
        p => p.etapa_actual === 'defensa_presencial'
      );
    },
    propuestasEnDefensaPendientesEstudiante() {
      return this.propuestasEstudiante.filter(
        p => p.etapa_actual === 'defensa_presencial' && p.estatus === 'pendiente'
      );
    },
    yaEstaEnDefensaPresencial() {
      return this.propuestasEnDefensaPendientesEstudiante.length > 0;
    },
    tieneRevisionPendientePrevia() {
      return this.propuestasEstudiante.some(
        p => p.estatus === 'pendiente' && p.etapa_actual !== 'defensa_presencial'
      );
    },
    puedeElegirDefensaPresencial() {
      if (this.tieneRevisionPendientePrevia) return false;
      return this.propuestasAprobadasComisionEstudiante.some(p => p.estatus === 'aprobado');
    },
    tienePropuestasRechazadasEstudiante() {
      return this.propuestasPrincipalesEstudiante.some(p => p.estatus === 'rechazado');
    },
    cupoReemplazoPropuestas() {
      if (!this.propuestasPrincipalesEstudiante.length) return this.minPropuestasObligatorias;
      const faltantesParaTres =
        this.minPropuestasObligatorias - this.propuestasNoRechazadasEstudiante.length;
      return Math.max(1, faltantesParaTres);
    },
    numeroInicialNuevaPropuesta() {
      return this.propuestasPrincipalesEstudiante.length + 1;
    },
    siguienteRondaEstudiante() {
      if (!this.propuestasEstudiante.length) return 1;
      return Math.max(...this.propuestasEstudiante.map(p => Number(p.ronda) || 1)) + 1;
    },
    puedeEnviarNuevaPropuesta() {
      if (this.cargandoPropuestas) return true;
      if (!this.propuestasPrincipalesEstudiante.length) return true;

      return this.propuestasNoRechazadasEstudiante.length < this.minPropuestasObligatorias;
    },
    motivoBloqueoNuevaPropuesta() {
      if (this.propuestasNoRechazadasEstudiante.length >= this.minPropuestasObligatorias) {
        return 'Ya tienes tus 3 propuestas activas o aprobadas. Si alguna es rechazada por el docente o por la comisión, se habilitará el formulario para reemplazarla.';
      }
      return '';
    }
  },

  methods: {
    limpiarContextoEstudiante() {
      this.propuestasEstudiante = [];
      this.conteoVotosModificacionPorPropuesta = {};
      this.cargandoPropuestas = false;
      this.guardandoPropuesta = false;
      this.enviandoPropuestaDefensaId = null;
      this.avanzandoDefensa = false;
      this.errorPropuesta = '';
      this.mensajePropuestaOk = '';
      this.propuestaModificadaAbiertaId = null;
      this.borradorPropuestaModificada = { titulo: '', descripcion: '' };
      this.guardandoPropuestaModificada = false;
      if (window.AppUtils && typeof window.AppUtils.crearBorradoresIniciales === 'function') {
        this.borradoresPropuestas = window.AppUtils.crearBorradoresIniciales();
      } else {
        this.borradoresPropuestas = Array.from({ length: 3 }, () => ({
          titulo: '',
          descripcion: ''
        }));
      }
    },

    ordenarCronologicamenteSeguro(lista = []) {
      if (
        window.AppUtils &&
        typeof window.AppUtils.ordenarPropuestasCronologicamente === 'function'
      ) {
        return window.AppUtils.ordenarPropuestasCronologicamente(lista);
      }

      return [...lista].sort((a, b) => {
        const tiempoA = a?.creado_en ? new Date(a.creado_en).getTime() : 0;
        const tiempoB = b?.creado_en ? new Date(b.creado_en).getTime() : 0;
        if (!Number.isNaN(tiempoA) && !Number.isNaN(tiempoB) && tiempoA !== tiempoB) {
          return tiempoA - tiempoB;
        }
        return (Number(a?.id) || 0) - (Number(b?.id) || 0);
      });
    },

    async cargarConteoVotosModificacion(propuestasIds = []) {
      if (!propuestasIds.length) {
        this.conteoVotosModificacionPorPropuesta = {};
        return;
      }

      const idsLimpios = propuestasIds
        .map(id => Number(id))
        .filter(id => Number.isInteger(id) && id > 0);

      if (!idsLimpios.length) {
        this.conteoVotosModificacionPorPropuesta = {};
        return;
      }

      const { data, error } = await window.sbClient.rpc(
        'contar_votos_modificacion_mis_propuestas',
        { p_propuestas_ids: idsLimpios }
      );

      if (error) {
        console.warn('No se pudo consultar el conteo de votos de modificación:', error);
        return;
      }

      const mapa = {};
      (data || []).forEach(fila => {
        mapa[Number(fila.propuesta_id)] = Number(fila.cantidad_modificacion) || 0;
      });
      this.conteoVotosModificacionPorPropuesta = mapa;
    },

    obtenerCodigoPropuesta(prop, idx = 0) {
      if (prop?.numero_propuesta !== undefined && prop?.numero_propuesta !== null) {
        return String(prop.numero_propuesta);
      }
      return String(idx + 1);
    },

    obtenerMaximoPropuestasModificadas(prop) {
      if (!prop || prop.propuesta_padre_id) return 0;
      if (prop.estatus !== 'aprobado_con_modificacion') return 0;

      const votosMod = Number(this.conteoVotosModificacionPorPropuesta[Number(prop.id)] || 0);
      return Math.max(votosMod, 1);
    },

    obtenerCantidadModificadasEnviadas(propuestaId) {
      return this.propuestasEstudiante.filter(
        p => Number(p.propuesta_padre_id) === Number(propuestaId)
      ).length;
    },

    obtenerCupoRestanteModificadas(prop) {
      const maximo = this.obtenerMaximoPropuestasModificadas(prop);
      if (maximo <= 0) return 0;
      const enviadas = this.obtenerCantidadModificadasEnviadas(prop.id);
      return Math.max(0, maximo - enviadas);
    },

    puedeAgregarPropuestaModificada(prop) {
      return this.obtenerCupoRestanteModificadas(prop) > 0;
    },

    puedeEnviarPropuestaADefensa(prop) {
      if (!prop || !prop.id) return false;
      return prop.estatus === 'aprobado' && prop.etapa_actual !== 'defensa_presencial';
    },

    obtenerEtiquetaSiguienteModificada(prop, idx = 0) {
      const codigoBase = this.obtenerCodigoPropuesta(prop, idx);
      const cantidadHijas = this.obtenerCantidadModificadasEnviadas(prop.id);
      return `${codigoBase}.${cantidadHijas + 1}`;
    },

    alternarFormularioModificada(prop) {
      this.errorPropuesta = '';
      if (Number(this.propuestaModificadaAbiertaId) === Number(prop.id)) {
        this.propuestaModificadaAbiertaId = null;
        this.borradorPropuestaModificada = { titulo: '', descripcion: '' };
        return;
      }

      this.propuestaModificadaAbiertaId = prop.id;
      this.borradorPropuestaModificada = {
        titulo: prop.titulo || '',
        descripcion: prop.descripcion || ''
      };
    },

    async guardarPropuestaModificada(propPadre, idxPadre = 0) {
      this.errorPropuesta = '';
      this.mensajePropuestaOk = '';

      if (!this.usuarioAuth?.id || !propPadre?.id) return;
      if (!this.puedeAgregarPropuestaModificada(propPadre)) {
        this.errorPropuesta = 'Ya alcanzaste el límite de propuestas modificadas permitido para esta propuesta.';
        return;
      }

      const titulo = (this.borradorPropuestaModificada.titulo || '').trim();
      const descripcion = (this.borradorPropuestaModificada.descripcion || '').trim();
      const codigoDerivado = this.obtenerEtiquetaSiguienteModificada(propPadre, idxPadre);

      if (!titulo || !descripcion) {
        this.errorPropuesta = `Debes completar el título y la descripción de la Propuesta ${codigoDerivado}.`;
        return;
      }

      this.guardandoPropuestaModificada = true;
      try {
        const nuevaModificada = {
          estudiante_id: this.usuarioAuth.id,
          propuesta_padre_id: propPadre.id,
          titulo,
          descripcion,
          ronda: propPadre.ronda || 1,
          etapa_actual: 'defensa_presencial',
          fase_votacion: 'defensa_presencial',
          estatus: 'pendiente',
          a_destiempo: this.entregaSeriaADestiempo
        };

        const { error } = await window.sbClient
          .from('propuestas')
          .insert([nuevaModificada]);

        if (error) {
          console.error('Error guardando propuesta modificada:', error);
          this.errorPropuesta = `No se pudo guardar la propuesta modificada: ${error.message}`;
          return;
        }

        this.propuestaModificadaAbiertaId = null;
        this.borradorPropuestaModificada = { titulo: '', descripcion: '' };
        this.mensajePropuestaOk =
          `La Propuesta ${codigoDerivado} fue registrada y enviada directamente a Defensa Presencial.`;

        await this.cargarPropuestasEstudiante(this.usuarioAuth.id);
      } finally {
        this.guardandoPropuestaModificada = false;
      }
    },

    async enviarPropuestaADefensaPresencial(prop, idx = 0) {
      this.errorPropuesta = '';
      this.mensajePropuestaOk = '';

      if (!this.usuarioAuth?.id || !prop?.id) return;
      if (!this.puedeEnviarPropuestaADefensa(prop)) {
        this.errorPropuesta = 'Solo las propuestas aprobadas fuera de Defensa Presencial pueden enviarse a esta etapa.';
        return;
      }
      if (this.tieneRevisionPendientePrevia) {
        this.errorPropuesta = 'Espera a que finalice la revisión de tus propuestas pendientes antes de pasar a Defensa Presencial.';
        return;
      }

      const codigoProp = this.obtenerCodigoPropuesta(prop, idx);
      this.enviandoPropuestaDefensaId = prop.id;

      try {
        const { error } = await window.sbClient
          .from('propuestas')
          .update({
            etapa_actual: 'defensa_presencial',
            fase_votacion: 'defensa_presencial',
            estatus: 'pendiente',
            actualizado_en: new Date().toISOString()
          })
          .eq('id', prop.id)
          .eq('estudiante_id', this.usuarioAuth.id);

        if (error) {
          console.error('Error enviando propuesta a defensa presencial:', error);
          this.errorPropuesta = `No se pudo enviar la Propuesta ${codigoProp} a Defensa Presencial: ${error.message}`;
          return;
        }

        this.mensajePropuestaOk =
          `La Propuesta ${codigoProp} ("${prop.titulo}") fue enviada a la fase de Defensa Presencial.`;
        await this.cargarPropuestasEstudiante(this.usuarioAuth.id);
      } finally {
        this.enviandoPropuestaDefensaId = null;
      }
    },

    agregarBloquePropuesta() {
      this.borradoresPropuestas.push({ titulo: '', descripcion: '' });
    },

    eliminarBloquePropuesta(indice) {
      if (indice < this.cupoReemplazoPropuestas) return;
      this.borradoresPropuestas.splice(indice, 1);
    },

    prepararBorradoresEstudiante() {
      if (!this.puedeEnviarNuevaPropuesta) return;
      const cantidad = this.propuestasPrincipalesEstudiante.length === 0
        ? this.minPropuestasObligatorias
        : this.cupoReemplazoPropuestas;

      if (window.AppUtils && typeof window.AppUtils.crearBorradoresIniciales === 'function') {
        this.borradoresPropuestas = window.AppUtils.crearBorradoresIniciales(cantidad);
      } else {
        this.borradoresPropuestas = Array.from({ length: Math.max(1, cantidad) }, () => ({
          titulo: '',
          descripcion: ''
        }));
      }
    },

    async cargarPropuestasEstudiante(estudianteId) {
      this.cargandoPropuestas = true;
      const { data, error } = await window.sbClient
        .from('propuestas')
        .select('*')
        .eq('estudiante_id', estudianteId)
        .order('id', { ascending: true });

      if (error) {
        console.error('Error cargando propuestas del estudiante:', error);
      } else {
        const filas = data || [];
        await this.cargarConteoVotosModificacion(filas.map(p => p.id));

        if (window.AppUtils && typeof window.AppUtils.construirMapaNumeracionPorEstudiante === 'function') {
          const { agrupadas } = window.AppUtils.construirMapaNumeracionPorEstudiante(filas);
          this.propuestasEstudiante = agrupadas.get(estudianteId) || [];
        } else {
          const ordenadas = this.ordenarCronologicamenteSeguro(filas);
          this.propuestasEstudiante = ordenadas.map((p, idx) => ({
            ...p,
            numero_propuesta: String(idx + 1),
            es_propuesta_modificada: Boolean(p.propuesta_padre_id)
          }));
        }
        this.prepararBorradoresEstudiante();
      }
      this.cargandoPropuestas = false;
    },

    async crearPropuestasEstudiante() {
      this.errorPropuesta = '';
      this.mensajePropuestaOk = '';

      if (!this.usuarioAuth?.id) return;
      if (!this.puedeEnviarNuevaPropuesta) {
        this.errorPropuesta = this.motivoBloqueoNuevaPropuesta;
        return;
      }

      const requeridasObligatorias = this.propuestasPrincipalesEstudiante.length === 0
        ? this.minPropuestasObligatorias
        : this.cupoReemplazoPropuestas;

      for (let i = 0; i < requeridasObligatorias; i++) {
        const tituloOblig = (this.borradoresPropuestas[i]?.titulo || '').trim();
        const descOblig = (this.borradoresPropuestas[i]?.descripcion || '').trim();
        const numeroProp = this.numeroInicialNuevaPropuesta + i;
        if (!tituloOblig || !descOblig) {
          this.errorPropuesta = `Debes completar obligatoriamente el título y la descripción de la Propuesta ${numeroProp}.`;
          return;
        }
      }

      const propuestasCompletas = [];
      for (let i = 0; i < this.borradoresPropuestas.length; i++) {
        const titulo = (this.borradoresPropuestas[i].titulo || '').trim();
        const descripcion = (this.borradoresPropuestas[i].descripcion || '').trim();
        const numeroProp = this.numeroInicialNuevaPropuesta + i;

        if (!titulo || !descripcion) {
          this.errorPropuesta = `En la Propuesta ${numeroProp} debes completar tanto el título como la descripción.`;
          return;
        }

        propuestasCompletas.push({
          estudiante_id: this.usuarioAuth.id,
          titulo,
          descripcion,
          ronda: this.siguienteRondaEstudiante,
          etapa_actual: 'primer_filtro',
          estatus: 'pendiente',
          a_destiempo: this.entregaSeriaADestiempo
        });
      }

      this.guardandoPropuesta = true;
      try {
        const { error } = await window.sbClient
          .from('propuestas')
          .insert(propuestasCompletas);

        if (error) {
          console.error('Error al guardar propuestas:', error);
          this.errorPropuesta = `No se pudieron guardar las propuestas: ${error.message}`;
          return;
        }

        this.mensajePropuestaOk = `${propuestasCompletas.length} ${propuestasCompletas.length === 1 ? 'propuesta registrada' : 'propuestas registradas'} correctamente.`;
        await this.cargarPropuestasEstudiante(this.usuarioAuth.id);
      } finally {
        this.guardandoPropuesta = false;
      }
    },

    async avanzarADefensaPresencial() {
      this.errorPropuesta = '';
      this.mensajePropuestaOk = '';

      if (!this.usuarioAuth?.id) return;
      if (!this.puedeElegirDefensaPresencial) {
        this.errorPropuesta = 'Debes tener al menos una propuesta aprobada por la comisión para pasar a defensa presencial.';
        return;
      }

      const idsAprobadas = this.propuestasAprobadasComisionEstudiante
        .filter(p => p.estatus === 'aprobado')
        .map(p => p.id);

      if (!idsAprobadas.length) {
        this.errorPropuesta = 'No hay propuestas aprobadas listas para pasar a defensa presencial.';
        return;
      }

      this.avanzandoDefensa = true;

      try {
        const { error } = await window.sbClient
          .from('propuestas')
          .update({
            etapa_actual: 'defensa_presencial',
            fase_votacion: 'defensa_presencial',
            estatus: 'pendiente',
            actualizado_en: new Date().toISOString()
          })
          .in('id', idsAprobadas);

        if (error) {
          console.error('Error avanzando propuestas a defensa presencial:', error);
          this.errorPropuesta = `No se pudo confirmar el pase a defensa presencial: ${error.message}`;
          return;
        }

        this.mensajePropuestaOk =
          `¡Listo! ${idsAprobadas.length === 1 ? 'Tu propuesta aprobada pasó' : 'Tus propuestas aprobadas pasaron'} a la fase de Defensa Presencial.`;
        await this.cargarPropuestasEstudiante(this.usuarioAuth.id);
      } finally {
        this.avanzandoDefensa = false;
      }
    }
  }
};