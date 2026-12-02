window.ModuloEstudiante = {
  data() {
    return {
      propuestasEstudiante: [],
      cargandoPropuestas: false,
      guardandoPropuesta: false,
      avanzandoDefensa: false,
      errorPropuesta: '',
      mensajePropuestaOk: '',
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
    propuestasNoRechazadasEstudiante() {
      return this.propuestasEstudiante.filter(p => p.estatus !== 'rechazado');
    },
    propuestasAprobadasComisionEstudiante() {
      return this.propuestasEstudiante.filter(
        p =>
          (p.estatus === 'aprobado' || p.estatus === 'aprobado_con_modificacion') &&
          p.etapa_actual !== 'defensa_presencial'
      );
    },
    propuestasEnDefensaEstudiante() {
      return this.propuestasEstudiante.filter(
        p => p.etapa_actual === 'defensa_presencial'
      );
    },
    yaEstaEnDefensaPresencial() {
      return this.propuestasEnDefensaEstudiante.length > 0;
    },
    puedeElegirDefensaPresencial() {
      if (this.yaEstaEnDefensaPresencial) return false;
      const tienePendientesRevision = this.propuestasEstudiante.some(
        p => p.estatus === 'pendiente'
      );
      if (tienePendientesRevision) return false;
      return this.propuestasAprobadasComisionEstudiante.length > 0;
    },
    tienePropuestasRechazadasEstudiante() {
      return this.propuestasEstudiante.some(p => p.estatus === 'rechazado');
    },
    cupoReemplazoPropuestas() {
      if (!this.propuestasEstudiante.length) return this.minPropuestasObligatorias;
      const faltantesParaTres =
        this.minPropuestasObligatorias - this.propuestasNoRechazadasEstudiante.length;
      return Math.max(1, faltantesParaTres);
    },
    numeroInicialNuevaPropuesta() {
      return this.propuestasEstudiante.length + 1;
    },
    siguienteRondaEstudiante() {
      if (!this.propuestasEstudiante.length) return 1;
      return Math.max(...this.propuestasEstudiante.map(p => Number(p.ronda) || 1)) + 1;
    },
    puedeEnviarNuevaPropuesta() {
      if (this.cargandoPropuestas) return true;
      if (this.yaEstaEnDefensaPresencial) return false;
      if (!this.propuestasEstudiante.length) return true;

      return this.propuestasNoRechazadasEstudiante.length < this.minPropuestasObligatorias;
    },
    motivoBloqueoNuevaPropuesta() {
      if (this.yaEstaEnDefensaPresencial) {
        return 'Ya confirmaste tu pase a Defensa Presencial con tus propuestas aprobadas.';
      }
      if (this.propuestasNoRechazadasEstudiante.length >= this.minPropuestasObligatorias) {
        return 'Ya tienes tus 3 propuestas activas o aprobadas. Si alguna es rechazada por el docente o por la comisión, se habilitará el formulario para reemplazarla.';
      }
      return '';
    }
  },

  methods: {
    limpiarContextoEstudiante() {
      this.propuestasEstudiante = [];
      this.cargandoPropuestas = false;
      this.guardandoPropuesta = false;
      this.avanzandoDefensa = false;
      this.errorPropuesta = '';
      this.mensajePropuestaOk = '';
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

    agregarBloquePropuesta() {
      this.borradoresPropuestas.push({ titulo: '', descripcion: '' });
    },

    eliminarBloquePropuesta(indice) {
      if (indice < this.cupoReemplazoPropuestas) return;
      this.borradoresPropuestas.splice(indice, 1);
    },

    prepararBorradoresEstudiante() {
      if (!this.puedeEnviarNuevaPropuesta) return;
      const cantidad = this.propuestasEstudiante.length === 0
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
        const ordenadas = this.ordenarCronologicamenteSeguro(data || []);
        this.propuestasEstudiante = ordenadas.map((p, idx) => ({
          ...p,
          numero_propuesta: idx + 1
        }));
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

      const requeridasObligatorias = this.propuestasEstudiante.length === 0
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

      const idsAprobadas = this.propuestasAprobadasComisionEstudiante.map(p => p.id);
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