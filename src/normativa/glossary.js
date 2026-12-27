'use strict';

/**
 * Glosario completo en lenguaje sencillo para emprendedores, corredores e inmobiliarias en Chile.
 * Explica cada sigla, trámite, certificado y concepto municipal, urbanístico, sanitario y tributario.
 */

const GLOSSARY_CATEGORIES = [
  {
    id: 'urbanismo_dom',
    name: 'Local, Urbanismo y Municipalidad (DOM)',
    description: 'Conceptos que definen si el lugar físico sirve para tu negocio según las reglas de la municipalidad.',
    terms: [
      {
        term: 'CIP (Certificado de Informaciones Previas)',
        aka: 'Uso de suelo · Certificado municipal del predio',
        simple:
          'Es el "carnet de identidad urbanístico" de un terreno o local. Lo emite la municipalidad y dice oficialmente qué tipos de negocios están permitidos, condicionados o prohibidos en esa dirección exacta.',
        example:
          'Antes de arrendar un local para una cafetería, pides el CIP para confirmar que esa zona permite gastronomía y cuántos estacionamientos exige.',
        where: 'Dirección de Obras Municipales (DOM) de tu comuna, usando el número de Rol SII.'
      },
      {
        term: 'DOM (Dirección de Obras Municipales)',
        aka: 'Obras Municipales',
        simple:
          'Es el departamento dentro de cada municipalidad que revisa y aprueba las construcciones, entrega el CIP, otorga la Recepción Definitiva y autoriza cambios de destino.',
        example:
          'Si quieres transformar una casa en clínica dental, el trámite de Cambio de Destino se ingresa en la DOM.',
        where: 'En la Municipalidad de cualquiera de las 346 comunas de Chile.'
      },
      {
        term: 'PRC (Plan Regulador Comunal) y PRMS',
        aka: 'Plano regulador · Zonificación',
        simple:
          'Es el mapa y reglamento de la comuna que divide la ciudad en zonas (residencial, comercial, mixta, industrial) y fija qué actividades se pueden instalar en cada calle. El PRMS es el plan mayor que cubre toda la Región Metropolitana.',
        example:
          'Una calle puede ser Zona Mixta (acepta tiendas y cafés), mientras la calle de atrás puede ser exclusivamente residencial (no acepta talleres ni restaurantes).',
        where: 'Portal de la municipalidad y Observatorio Urbano del MINVU.'
      },
      {
        term: 'Uso de Suelo / Zonificación',
        aka: 'Destino permitido',
        simple:
          'Es la regla que indica para qué se puede usar una propiedad: vivienda, comercio, salud, educación, deporte, taller o industria.',
        example:
          'Si un terreno solo tiene uso de suelo "Residencial", no podrás obtener patente comercial normal salvo que califiques como Microempresa Familiar.',
        where: 'Se confirma oficialmente leyendo el CIP de la propiedad.'
      },
      {
        term: 'Recepción Definitiva de Obras',
        aka: 'Recepción final municipal',
        simple:
          'Es el certificado municipal que confirma que el local fue construido con permiso legal, cumple las normas de seguridad y está aprobado oficialmente con su destino (por ejemplo, "local comercial").',
        example:
          'Si el dueño amplió la cocina sin permiso y nunca regularizó, la municipalidad observará la Recepción Definitiva al pedir patente.',
        where: 'Archivo de la DOM de la comuna (o copia en manos del propietario).'
      },
      {
        term: 'Cambio de Destino',
        aka: 'Habilitación comercial de casa u oficina',
        simple:
          'Es el trámite con arquitecto ante la DOM para transformar legalmente una propiedad que hoy figura como "Casa" u "Oficina" en un "Local Comercial" o "Centro Médico".',
        example:
          'Si arriendas una casa antigua para poner un restaurante, deberás tramitar Cambio de Destino antes de obtener patente definitiva.',
        where: 'Dirección de Obras Municipales (DOM) patrocinado por un arquitecto.'
      },
      {
        term: 'OGUC (Ordenanza General de Urbanismo y Construcciones)',
        aka: 'D.S. N° 47 MINVU',
        simple:
          'Es el gran manual de construcción y urbanismo que rige en todo Chile. Define desde los requisitos de baños accesibles hasta qué tipo de calle necesita un local según su tamaño.',
        example:
          'La OGUC exige que los locales con atención de público cumplan accesibilidad universal (D.S. 50) y medidas de evacuación.',
        where: 'Norma nacional vigente publicada por el MINVU / BCN.'
      },
      {
        term: 'Rol de Avalúo SII (Número de Rol)',
        aka: 'Rol de la propiedad',
        simple:
          'Es el código numérico único (por ejemplo `1245-12`) con el que el Servicio de Impuestos Internos identifica cada terreno, casa, departamento o local comercial.',
        example:
          'Te lo pedirán siempre para sacar el CIP en la municipalidad y para registrar tu domicilio comercial en el SII.',
        where: 'En la boleta de contribuciones, escritura o certificado de avalúo fiscal en www.sii.cl.'
      },
      {
        term: 'Accesibilidad Universal (Ley 20.422 / D.S. 50)',
        aka: 'Ruta accesible y baño universal',
        simple:
          'Norma obligatoria que exige que personas con movilidad reducida puedan entrar y circular sin barreras (rampas suaves, ancho de puertas y baño accesible cuando corresponde).',
        example:
          'Si tu local tiene un escalón en la entrada y atiendes público, te pedirán habilitar rampa o acceso universal según normativa.',
        where: 'Fiscalizado por la DOM al aprobar habilitaciones y cambios de destino.'
      },
      {
        term: 'Regularización de Obras / Ampliaciones',
        aka: 'Poner al día metros no declarados',
        simple:
          'Proceso para legalizar ante la municipalidad construcciones o modificaciones hechas en el pasado sin permiso de edificación.',
        example:
          'Si el plano dice 60 m² pero el local hoy tiene 90 m² techados, hay que regularizar esos 30 m² para que calce la Recepción Definitiva.',
        where: 'Dirección de Obras Municipales (DOM) con arquitecto.'
      },
      {
        term: 'Pasaporte Comercial del Inmueble',
        aka: 'Expediente digital LOCALCHECK',
        simple:
          'Es la ficha digital reutilizable que crea LOCALCHECK para una propiedad: guarda su dirección, CIP, recepción, rubros evaluados, restricciones y documentos pendientes para no investigarla desde cero cada vez.',
        example:
          'Un corredor comparte el enlace del Pasaporte Comercial con 5 interesados distintos sin rehacer la investigación normativa.',
        where: 'Se genera automáticamente dentro de tu panel de LOCALCHECK.'
      }
    ]
  },
  {
    id: 'patentes_arriendo',
    name: 'Patentes Municipales y Contratos',
    description: 'Todo sobre el permiso municipal para abrir las puertas al público y cómo protegerte al arrendar.',
    terms: [
      {
        term: 'Patente Municipal (Comercial, Industrial o Profesional)',
        aka: 'Permiso de funcionamiento municipal',
        simple:
          'Es el permiso obligatorio que entrega la municipalidad para que puedas abrir y operar legalmente un negocio en una comuna. Se paga dos veces al año (enero y julio).',
        example:
          'Aunque ya tengas empresa e Inicio de Actividades en el SII, abrir sin Patente Municipal expone el local a multas y clausura.',
        where: 'Departamento de Rentas y Patentes de la municipalidad correspondiente.'
      },
      {
        term: 'Patente Provisoria (hasta 1 año)',
        aka: 'Patente temporal Art. 26 D.L. 3.063',
        simple:
          'Permite abrir y trabajar por hasta 1 año mientras terminas trámites pendientes (como la Recepción Definitiva), siempre que el uso de suelo (CIP) sea permitido. Ojo: en alimentos o salud NO reemplaza la Resolución Sanitaria.',
        example:
          'Si tu local cumple con el uso de suelo pero está terminando una regularización menor en la DOM, puedes pedir Patente Provisoria para empezar a vender.',
        where: 'Departamento de Rentas de la municipalidad.'
      },
      {
        term: 'Patente de Alcoholes (Ley N° 19.925)',
        aka: 'Botillería, bar, restaurante con alcohol',
        simple:
          'Permiso especial para vender bebidas alcohólicas (envasadas o para consumir en el local). Exige certificado de antecedentes, declaración notarial Art. 4°, opinión de la Junta de Vecinos, aprobación del Concejo Municipal y estar a más de 100 metros de colegios o hospitales.',
        example:
          'Las patentes de botillería (Clase A) tienen cupo limitado por comuna: si no hay cupos nuevos, hay que comprar y trasladar una patente existente.',
        where: 'Rentas Municipales y Concejo Municipal de la comuna.'
      },
      {
        term: 'Microempresa Familiar — MEF (Ley N° 19.749)',
        aka: 'Patente simplificada desde tu casa',
        simple:
          'Beneficio legal para emprender desde tu propia casa o departamento sin hacer Cambio de Destino. Requisitos: vivir ahí, actividad inofensiva (sin ruidos ni humos molestos), máximo 5 trabajadores externos y activos productivos bajo 1.000 UF (sin contar el valor de la casa).',
        example:
          'Ideal para pastelería artesanal en casa, tienda online con bodega pequeña, costurería o servicios técnicos livianos.',
        where: 'Municipalidad (Formulario único MEF) y SII.'
      },
      {
        term: 'Ley de Rentas Municipales (D.L. N° 3.063)',
        aka: 'Norma madre de las patentes en Chile',
        simple:
          'Es la ley chilena que regula quién debe pagar patente municipal, qué documentos se exigen y cómo se calcula su valor (entre 2,5 y 5 por mil del Capital Propio, o 1 UTM anual en patentes profesionales).',
        example:
          'El Artículo 26 de esta ley es el que ordena verificar el uso de suelo y permisos sanitarios antes de entregar la patente.',
        where: 'Biblioteca del Congreso Nacional (BCN) — rige en las 346 comunas.'
      },
      {
        term: 'Cláusula Suspensiva de Arriendo',
        aka: 'Protección al firmar contrato',
        simple:
          'Es un párrafo clave que te recomendamos poner en tu contrato de arriendo: dice que si la municipalidad o SEREMI rechazan la patente para tu rubro por causas del inmueble, puedes terminar el contrato sin perder tu garantía.',
        example:
          'Te evita quedar amarrado pagando 12 meses de arriendo por un local donde nunca te dejaron abrir tu restaurante.',
        where: 'Se redacta dentro del contrato de arriendo antes de firmar ante notario.'
      },
      {
        term: 'Reglamento de Copropiedad Inmobiliaria (Ley N° 21.442)',
        aka: 'Reglas del edificio o strip center',
        simple:
          'Es el reglamento interno inscrito de un edificio, galería o condominio. Aunque la municipalidad permita un rubro, si el Reglamento de Copropiedad prohíbe expresamente ese giro (por ejemplo comida caliente o mascotas), no podrás instalarlo.',
        example:
          'Muchos edificios de oficinas prohíben restaurantes con ductos o atención de público en horario nocturno.',
        where: 'Administración del edificio o Conservador de Bienes Raíces.'
      },
      {
        term: 'Contrato de Comodato / Autorización de Uso',
        aka: 'Préstamo gratuito del inmueble',
        simple:
          'Documento firmado ante notario donde el dueño del inmueble (por ejemplo un familiar o un socio) te autoriza gratuitamente a usar esa dirección para tu negocio ante el SII y la municipalidad.',
        example:
          'Si usas una propiedad que está a nombre de tus padres o de tu socio persona natural, necesitas un comodato o arriendo notarial.',
        where: 'Notaría Pública (acompañado del dominio vigente del propietario).'
      },
      {
        term: 'Certificado de Dominio Vigente (CBR)',
        aka: 'Acreditación de quién es el dueño real',
        simple:
          'Certificado emitido por el Conservador de Bienes Raíces que demuestra quién es actualmente el dueño legal de una propiedad y que la escritura sigue vigente.',
        example:
          'Te lo piden si eres dueño del local o para verificar que la persona que te firma el contrato de arriendo es realmente la propietaria.',
        where: 'Conservador de Bienes Raíces correspondiente a la comuna.'
      }
    ]
  },
  {
    id: 'sii_empresa',
    name: 'Impuestos, SII y Creación de Empresa',
    description: 'Conceptos tributarios explicados sin enredos para iniciar actividades y emitir boletas o facturas.',
    terms: [
      {
        term: 'Inicio de Actividades (SII)',
        aka: 'Inscripción comercial en Impuestos Internos',
        simple:
          'Es el aviso oficial que le das al Servicio de Impuestos Internos (SII) diciendo: "desde hoy empiezo a trabajar en este rubro y en esta dirección". Sin esto no puedes emitir boletas, facturas ni pedir patente municipal.',
        example:
          'En LOCALCHECK analizamos qué categoría te conviene, autollenamos tus datos con tus documentos y lo tramitamos por ti.',
        where: 'Portal Mi SII (www.sii.cl) — o guiado completo en nuestro Escalón 3.'
      },
      {
        term: 'Clave Tributaria del SII y ClaveÚnica',
        aka: 'Llave digital para trámites',
        simple:
          'La Clave Tributaria es tu contraseña personal en www.sii.cl para declarar impuestos, iniciar actividades y dar boletas. La ClaveÚnica es la clave general del Estado de Chile (sirve para ingresar al SII, SEREMI, Registro Civil y municipalidades).',
        example:
          'Si aún no tienes Clave Tributaria del SII, en nuestro Paquete de Inicio de Actividades te la creamos incluida sin costo extra.',
        where: 'www.sii.cl (Clave Tributaria) y claveunica.gob.cl (ClaveÚnica).'
      },
      {
        term: 'Primera Categoría vs Segunda Categoría',
        aka: 'Comercio/Empresas (IVA) vs Honorarios',
        simple:
          'Primera Categoría es para negocios que venden productos, alimentos o prestan servicios comerciales usando capital o local (emiten boletas/facturas con 19% IVA). Segunda Categoría es para personas que solo venden su trabajo profesional o técnico personal (emiten boletas de honorarios sin IVA).',
        example:
          'Una cafetería o tienda de ropa siempre es Primera Categoría; un psicólogo o diseñador independiente suele ser Segunda Categoría.',
        where: 'Se define al hacer el Inicio de Actividades en el SII.'
      },
      {
        term: 'Código de Actividad Económica (CIIU / Giro SII)',
        aka: 'Giro comercial',
        simple:
          'Es un código de 6 dígitos del SII (como `561000` para cafeterías/restaurantes o `960200` para peluquerías) que describe exactamente a qué se dedica tu negocio.',
        example:
          'Elegir bien los códigos evita rechazos en la municipalidad y te permite facturar todo lo que realmente vendes.',
        where: 'Clasificador oficial de Códigos de Actividad Económica del SII.'
      },
      {
        term: 'Régimen Pro Pyme General (Art. 14 D N° 3)',
        aka: 'Régimen tributario para pymes en crecimiento',
        simple:
          'Régimen tributario creado para pequeñas y medianas empresas: permite llevar contabilidad simplificada, pagar una tasa de impuesto reducida y reinvertir utilidades dentro de la empresa.',
        example:
          'Recomendado cuando tienes socios, planeas crecer rápido o reinvertir tus ganancias en stock y maquinaria.',
        where: 'Se selecciona al iniciar actividades en el SII.'
      },
      {
        term: 'Régimen Pro Pyme Transparente (Art. 14 D N° 8)',
        aka: 'Régimen simplificado sin impuesto corporativo doble',
        simple:
          'La empresa queda liberada de pagar el impuesto de primera categoría y las utilidades pasan directo a la declaración anual personal de los dueños (con rebajas si tus ingresos totales son bajos o medios).',
        example:
          'Muy conveniente para emprendedores que parten solos o en familia con ventas iniciales moderadas.',
        where: 'Se selecciona al iniciar actividades en el SII.'
      },
      {
        term: 'Capital Propio Inicial / Tributario',
        aka: 'Patrimonio con el que parte el negocio',
        simple:
          'Es el valor en dinero o bienes (equipos, mercadería, caja) con el que parte tu empresa. La municipalidad usa este número para calcular cuánto pagarás por tu patente semestral.',
        example:
          'Si partes con $2.000.000 de capital inicial, tu patente semestral suele quedar en el mínimo legal (1 UTM anual dividido en dos cuotas).',
        where: 'Se declara en el SII y en el formulario de Rentas Municipales.'
      },
      {
        term: 'SpA, EIRL y Sociedad Limitada (Tu Empresa en un Día)',
        aka: 'Tipos de empresa en Chile',
        simple:
          'Son personas jurídicas separadas de tu RUT personal para proteger tu patrimonio familiar. EIRL es para 1 dueño y 1 giro; SpA (Sociedad por Acciones) es la más flexible porque puedes partir solo, tener varios giros y sumar socios después; Ltda. es para 2 o más socios de confianza.',
        example:
          'Si vas a arrendar un local comercial o contratar personal, crear una SpA suele ser la opción más ordenada y flexible.',
        where: 'Registro de Empresas y Sociedades (www.registrodeempresasysociedades.cl).'
      },
      {
        term: 'Certificado de Vigencia y Poderes',
        aka: 'Certificados actualizados de sociedad',
        simple:
          'Documentos oficiales que prueban que tu empresa sigue activa hoy y quién tiene poder legal para firmar contratos y tramitar la patente. Las municipalidades exigen que tengan menos de 60 días desde su emisión.',
        example:
          'Si tu sociedad fue creada hace 1 año, debes descargar un Certificado de Vigencia fresco antes de ingresar la carpeta municipal.',
        where: 'Portal Tu Empresa en un Día (gratis/online) o Conservador de Bienes Raíces.'
      },
      {
        term: 'Boleta y Factura Electrónica SII + Certificado Digital',
        aka: 'Sistema para cobrar legalmente',
        simple:
          'Las boletas electrónicas se entregan a clientes finales y las facturas a otras empresas. Para firmar documentos tributarios en el SII necesitas un archivo personal llamado Certificado Digital.',
        example:
          'Con la App gratuita e-Boleta del SII y tu Certificado Digital activado puedes vender desde tu celular el mismo día que abres.',
        where: 'Sistema de Facturación Gratuito del SII (www.sii.cl).'
      }
    ]
  },
  {
    id: 'permisos_sectoriales',
    name: 'Permisos Sanitarios y Técnicos (SEREMI, SEC, ISP)',
    description: 'Autorizaciones adicionales obligatorias según tu rubro para garantizar higiene y seguridad.',
    terms: [
      {
        term: 'Resolución Sanitaria (SEREMI de Salud)',
        aka: 'Autorización sanitaria',
        simple:
          'Es el visto bueno del Ministerio de Salud que confirma que tu local cumple las reglas de higiene, baños, lavamanos, refrigeración, pisos lavables y seguridad sanitaria. Sin este permiso, la municipalidad NO puede darte patente en rubros de alimentos, salud o estética.',
        example:
          'Obligatoria para cafeterías, restaurantes, minimarkets, carnicerías, clínicas dentales, centros médicos y peluquerías/tatuajes.',
        where: 'SEREMI de Salud de tu región (trámite online en SEREMI en Línea / MIDAS).'
      },
      {
        term: 'Calificación Técnica de Actividad Inofensiva / Molesta',
        aka: 'Informe Sanitario para talleres y bodegas',
        simple:
          'Resolución de la SEREMI que evalúa si un taller, bodega o fábrica genera ruidos, olores o riesgos. Si te califican como "Inofensiva", puedes instalarte en muchas más zonas urbanas.',
        example:
          'Exigida para talleres mecánicos, imprentas, carpinterías, lavanderías industriales y centros de distribución.',
        where: 'SEREMI de Salud de tu región.'
      },
      {
        term: 'D.S. N° 977 (Reglamento Sanitario de los Alimentos)',
        aka: 'Norma de alimentos MINSAL',
        simple:
          'Es el reglamento que detalla exactamente cómo debe construirse y equiparse un local de comida: muros lavables, lavamanos separado del lavaplatos, cadena de frío, vestidor de personal y control de plagas.',
        example:
          'Si pones una cafetería, el fiscalizador de SEREMI revisará punto por punto lo que exige el D.S. 977.',
        where: 'MINSAL / SEREMI de Salud (rige en todo Chile).'
      },
      {
        term: 'Ducto de Extracción / Shaft / Cámara de Grasas',
        aka: 'Ventilación de cocina caliente',
        simple:
          'Sistema de campana y ducto que saca los humos, vapores y olores de la cocina hasta sobre el techo del edificio, más una trampa que evita que las grasas tapen el alcantarillado.',
        example:
          'En edificios de departamentos, si no existe un shaft aprobado para sacar el ducto a los 4 vientos, no podrás poner cocina caliente (restaurante).',
        where: 'Se revisa en terreno con especialista HVAC y Reglamento de Copropiedad.'
      },
      {
        term: 'Certificación Eléctrica TE1 (SEC)',
        aka: 'Inscripción eléctrica declarada',
        simple:
          'Certificado oficial emitido por un instalador eléctrico autorizado ante la SEC que acredita que los cables, enchufes y tablero eléctrico del local son seguros y soportan tus equipos.',
        example:
          'Muy pedido en locales de comida, cafeterías (máquinas de espresso/hornos), clínicas y locales comerciales grandes.',
        where: 'Instalador eléctrico autorizado en la Superintendencia de Electricidad y Combustibles (www.sec.cl).'
      },
      {
        term: 'Sello Verde / Certificación de Gas TC6 (SEC)',
        aka: 'Inscripción de instalación de gas',
        simple:
          'Certificado de la SEC que garantiza que las cañerías, llaves de paso, calefonts y cocinas a gas del local están instaladas sin fugas y con ventilación reglamentaria.',
        example:
          'Obligatorio si tu restaurante, panadería o lavandería utiliza hornos, cocinas o secadoras a gas.',
        where: 'Instalador de gas autorizado ante la SEC (www.sec.cl).'
      },
      {
        term: 'Autorización ISP (Instituto de Salud Pública)',
        aka: 'Permiso de farmacias y cosméticos',
        simple:
          'Permiso especializado del Instituto de Salud Pública requerido para instalar y operar farmacias, boticas, laboratorios o importadoras de medicamentos y cosméticos.',
        example:
          'Para abrir una farmacia necesitas autorización del ISP y contar con un Químico Farmacéutico como Director Técnico.',
        where: 'Instituto de Salud Pública de Chile (www.ispch.gob.cl).'
      },
      {
        term: 'REAS (Residuos de Establecimientos de Atención de Salud)',
        aka: 'Manejo de residuos clínicos',
        simple:
          'Reglamento sanitario que exige tener una sala o contenedor autorizado y contrato de retiro especial para desechos clínicos (jeringas, gasas, cortopunzantes).',
        example:
          'Exigido en clínicas dentales, centros médicos, laboratorios, estética clínica y veterinarias.',
        where: 'SEREMI de Salud de tu región (D.S. N° 6/2009 MINSAL).'
      }
    ]
  },
  {
    id: 'estados_marca',
    name: 'Estados de Diagnóstico y Marca',
    description: 'Cómo interpretar los resultados de LOCALCHECK y cómo proteger el nombre de tu negocio.',
    terms: [
      {
        term: 'Estado: Favorable según antecedentes',
        aka: 'Luz verde preliminar',
        simple:
          'Significa que los datos y certificados que ingresaste (como un CIP compatible y Recepción Definitiva) no muestran impedimentos evidentes para tu rubro en ese local. Puedes avanzar con confianza hacia tu carpeta y permisos.',
        example:
          'Local comercial con CIP permitido y Recepción Definitiva comercial para abrir una tienda o cafetería.',
        where: 'Resultado del Evaluador de Factibilidad de LOCALCHECK.'
      },
      {
        term: 'Estado: Condicionado',
        aka: 'Viable resolviendo requisitos',
        simple:
          'Tu negocio sí podría funcionar ahí, pero hay condiciones concretas que debes resolver antes de abrir (por ejemplo tramitar Cambio de Destino, instalar ducto de extracción, sacar SEREMI o verificar estacionamientos).',
        example:
          'Una casa en zona comercial que requiere Cambio de Destino o un café que requiere Resolución Sanitaria.',
        where: 'Resultado del Evaluador de Factibilidad de LOCALCHECK.'
      },
      {
        term: 'Estado: Incompatibilidad detectada',
        aka: 'Alerta roja — frena antes de invertir',
        simple:
          'Detectamos un bloqueo directo que impide habilitar ese giro ahí (por ejemplo, el CIP prohíbe ese uso, el Reglamento de Copropiedad prohíbe el giro o es imposible instalar extracción para cocina caliente). Te ahorra perder dinero.',
        example:
          'Cuando sale Incompatible, LOCALCHECK te recomienda comparar otros locales en vez de gastar en patente ahí.',
        where: 'Resultado del Evaluador de Factibilidad de LOCALCHECK.'
      },
      {
        term: 'Estado: Información insuficiente',
        aka: 'Faltan certificados clave para confirmar',
        simple:
          'LOCALCHECK nunca adivina si un local sirve solo por el nombre de la calle. Si todavía no tienes el CIP o la Recepción Definitiva, este estado te avisa exactamente qué certificado pedir primero.',
        example:
          'Puedes pasar directo al Escalón 2 (Carpeta de Patente) para que te ayudemos a recolectar y revisar esos certificados.',
        where: 'Resultado del Evaluador de Factibilidad de LOCALCHECK.'
      },
      {
        term: 'Registro de Marca Comercial (INAPI)',
        aka: 'Proteger el nombre y logo de tu negocio',
        simple:
          'Inscripción legal de tu nombre comercial y logotipo ante el Instituto Nacional de Propiedad Industrial por 10 años renovables, para que nadie más pueda copiarte el nombre ni obligarte a cambiar tus letreros.',
        example:
          'Crear una empresa SpA en el SII NO protege tu marca comercial: la marca solo se protege registrándola en INAPI.',
        where: 'Instituto Nacional de Propiedad Industrial (www.inapi.cl) — disponible en nuestro Escalón 4.'
      }
    ]
  }
];

function getAllGlossaryTermsCount() {
  return GLOSSARY_CATEGORIES.reduce((acc, c) => acc + c.terms.length, 0);
}

module.exports = {
  GLOSSARY_CATEGORIES,
  getAllGlossaryTermsCount
};
