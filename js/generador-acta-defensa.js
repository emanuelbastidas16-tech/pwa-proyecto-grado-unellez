window.GeneradorActaDefensa = {
  RUTA_LOGO_IZQUIERDO: './assets/logo-unellez.png',
  RUTA_LOGO_DERECHO: './assets/logo-ciencias-basicas.png',
  LOGO_IZQUIERDO_DATA_URL: '',
  LOGO_DERECHO_DATA_URL: '',

  traducirEstatusALetra(estatus) {
    const est = String(estatus || '').trim().toLowerCase();
    if (est === 'aprobado') return 'A';
    if (est === 'aprobado_con_modificacion') return 'M';
    if (est === 'rechazado') return 'R';
    return '';
  },

  obtenerFechaHoyISO() {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, '0');
    const dd = String(hoy.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  },

  formatearFechaActa(fechaISO) {
    if (!fechaISO) return '';
    const partes = String(fechaISO).split('-');
    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return String(fechaISO);
  },

  detectarFormatoImagen(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return 'PNG';
    const limpio = dataUrl.toLowerCase();
    if (limpio.startsWith('data:image/jpeg') || limpio.startsWith('data:image/jpg')) {
      return 'JPEG';
    }
    return 'PNG';
  },

  async cargarImagenComoDataUrl(ruta) {
    if (!ruta) return '';
    try {
      const resp = await fetch(ruta);
      if (!resp.ok) return '';
      const blob = await resp.blob();
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => reject(reader.error || new Error('No se pudo leer la imagen.'));
        reader.readAsDataURL(blob);
      });
    } catch (e) {
      console.warn('No se pudo cargar imagen para el acta PDF:', ruta, e);
      return '';
    }
  },

  async asegurarLogosCargados(datosActa = {}) {
    if (!datosActa.logoIzquierdo && !this.LOGO_IZQUIERDO_DATA_URL && this.RUTA_LOGO_IZQUIERDO) {
      this.LOGO_IZQUIERDO_DATA_URL = await this.cargarImagenComoDataUrl(this.RUTA_LOGO_IZQUIERDO);
    }
    if (!datosActa.logoDerecho && !this.LOGO_DERECHO_DATA_URL && this.RUTA_LOGO_DERECHO) {
      this.LOGO_DERECHO_DATA_URL = await this.cargarImagenComoDataUrl(this.RUTA_LOGO_DERECHO);
    }
  },

  async descargarPDF(datosActa) {
    const jspdfLib = window.jspdf;
    if (!jspdfLib || typeof jspdfLib.jsPDF !== 'function') {
      throw new Error('La librería jsPDF no está cargada. Verifica tu conexión o las etiquetas CDN en index.html.');
    }

    const { jsPDF } = jspdfLib;
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
    });

    if (typeof doc.autoTable !== 'function') {
      throw new Error('El complemento jspdf-autotable no está cargado en index.html.');
    }

    await this.asegurarLogosCargados(datosActa);

    const pageWidth = doc.internal.pageSize.getWidth();
    const marginX = 14;
    const contentWidth = pageWidth - marginX * 2;
    let y = 14;

    // 1. Logos superiores (izquierdo UNELLEZ / derecho Programa Ciencias Básicas y Aplicadas)
    const logoSize = 28;
    const logoY = y - 3;
    const logoIzq = datosActa.logoIzquierdo || this.LOGO_IZQUIERDO_DATA_URL;
    const logoDer = datosActa.logoDerecho || this.LOGO_DERECHO_DATA_URL;

    if (logoIzq) {
      doc.addImage(logoIzq, this.detectarFormatoImagen(logoIzq), marginX, logoY, logoSize, logoSize);
    }
    if (logoDer) {
      doc.addImage(
        logoDer,
        this.detectarFormatoImagen(logoDer),
        pageWidth - marginX - logoSize,
        logoY,
        logoSize,
        logoSize
      );
    }

    // 2. Membrete institucional (sin palabra suelta "UNELLEZ" arriba)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('UNIVERSIDAD NACIONAL EXPERIMENTAL', pageWidth / 2, y + 2, { align: 'center' });
    doc.text('DE LOS LLANOS OCCIDENTALES', pageWidth / 2, y + 6.2, { align: 'center' });
    doc.text('"EZEQUIEL ZAMORA"', pageWidth / 2, y + 10.4, { align: 'center' });
    doc.setFontSize(8.8);
    doc.text('VICERRECTORADO DE PLANIFICACIÓN Y DESARROLLO SOCIAL', pageWidth / 2, y + 14.5, { align: 'center' });
    doc.text('PROGRAMA CIENCIAS BÁSICAS Y APLICADAS', pageWidth / 2, y + 18.6, { align: 'center' });
    doc.text('SUB PROGRAMA INGENIERÍA INFORMÁTICA', pageWidth / 2, y + 22.7, { align: 'center' });
    doc.text('BARINAS ESTADO BARINAS', pageWidth / 2, y + 26.8, { align: 'center' });

    y += 31;

    // 3. Cuadro de datos de la sesión (sin bloque intermedio "PROGRAMA CIENCIAS BÁSICAS")
    const subprogramaTxt = String(datosActa.subprograma || 'INGENIERÍA EN INFORMÁTICA').toUpperCase();
    const periodoTxt = String(datosActa.periodo || '').toUpperCase();
    const subproyectoTxt = String(datosActa.subproyecto || 'PROYECTO DE GRADO').toUpperCase();
    const seccionTxt = String(datosActa.seccion || '').toUpperCase();
    const profesorTxt = String(datosActa.profesor || '').toUpperCase();
    const fechaTxt = this.formatearFechaActa(datosActa.fecha);

    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: [15, 23, 42],
        lineColor: [30, 41, 59],
        lineWidth: 0.25,
        cellPadding: 2
      },
      columnStyles: {
        0: { cellWidth: contentWidth * 0.58, fontStyle: 'bold' },
        1: { cellWidth: contentWidth * 0.42, fontStyle: 'bold' }
      },
      body: [
        [
          `SUBPROGRAMA: ${subprogramaTxt}`,
          `PERÍODO ACADÉMICO: ${periodoTxt}`
        ],
        [
          `SUBPROYECTO: ${subproyectoTxt}`,
          `SECCIÓN: ${seccionTxt}`
        ],
        [
          `PROFESOR (A): ${profesorTxt}`,
          `FECHA: ${fechaTxt}`
        ]
      ]
    });

    y = doc.lastAutoTable.finalY + 4;

    // 4. Recuadros separados para PRESENTACIÓN DE TÍTULOS y leyenda A / M / R
    const altoRecuadro = 6.2;
    doc.setDrawColor(30, 41, 59);
    doc.setLineWidth(0.25);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);

    doc.rect(marginX, y, contentWidth, altoRecuadro);
    doc.text('PRESENTACIÓN DE TÍTULOS', pageWidth / 2, y + 4.1, { align: 'center' });
    y += altoRecuadro + 1.5;

    doc.setFontSize(8.2);
    doc.rect(marginX, y, contentWidth, altoRecuadro);
    doc.text('A = APROBADO / M = MODIFICAR / R = REPROBADO', pageWidth / 2, y + 4.1, { align: 'center' });
    y += altoRecuadro + 2;

    // 5. Preparación de filas (mínimo 14 filas como el formato original)
    const filasDatos = Array.isArray(datosActa.filas) ? datosActa.filas : [];
    const totalFilas = Math.max(14, filasDatos.length);
    const bodyTabla = [];

    for (let i = 0; i < totalFilas; i++) {
      const numStr = String(i + 1).padStart(2, '0');
      const fila = filasDatos[i];
      if (fila) {
        bodyTabla.push([
          numStr,
          fila.cedula || '',
          String(fila.apellidoNombre || '').toUpperCase(),
          fila.t1 || '',
          fila.t2 || '',
          fila.t3 || '',
          fila.observaciones || '',
          ''
        ]);
      } else {
        bodyTabla.push([numStr, '', '', '', '', '', '', '']);
      }
    }

    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        textColor: [15, 23, 42],
        lineColor: [30, 41, 59],
        lineWidth: 0.25,
        cellPadding: 1.8,
        valign: 'middle',
        minCellHeight: 7.2
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        halign: 'center'
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 21, halign: 'center' },
        2: { cellWidth: 50, halign: 'left' },
        3: { cellWidth: 8, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 8, halign: 'center', fontStyle: 'bold' },
        5: { cellWidth: 8, halign: 'center', fontStyle: 'bold' },
        6: { cellWidth: 55, halign: 'left' },
        7: { cellWidth: contentWidth - 160, halign: 'center' }
      },
      head: [
        [
          { content: 'N.°', rowSpan: 2 },
          { content: 'C.I', rowSpan: 2 },
          { content: 'APELLIDO Y NOMBRE', rowSpan: 2 },
          { content: 'T', halign: 'center' },
          { content: 'T', halign: 'center' },
          { content: 'T', halign: 'center' },
          { content: 'OBSERVACIONES', rowSpan: 2 },
          { content: 'FIRMA', rowSpan: 2 }
        ],
        [
          { content: '1', halign: 'center' },
          { content: '2', halign: 'center' },
          { content: '3', halign: 'center' }
        ]
      ],
      body: bodyTabla
    });

    const seccionLimpia = (seccionTxt || 'SECCION').replace(/[^A-Z0-9_-]/gi, '_');
    const fechaLimpia = (datosActa.fecha || this.obtenerFechaHoyISO()).replace(/[^0-9-]/g, '');
    doc.save(`Registro_Defensa_Presencial_${seccionLimpia}_${fechaLimpia}.pdf`);
  }
};