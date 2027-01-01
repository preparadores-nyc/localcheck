import 'dart:convert';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/localcheck_api.dart';
import '../theme/localcheck_theme.dart';
import '../widgets/satellite_map_card.dart';

class PatentAdvisorScreen extends StatefulWidget {
  final LocalCheckApi api;
  final List<Map<String, dynamic>> communes;
  final List<Map<String, dynamic>> patentTypes;
  final List<Map<String, dynamic>> activities;
  final Map<String, dynamic>? user;
  final VoidCallback onOrderCreated;
  final VoidCallback onGoToAddress;
  final VoidCallback onRequestSignIn;

  const PatentAdvisorScreen({
    super.key,
    required this.api,
    required this.communes,
    required this.patentTypes,
    required this.activities,
    required this.user,
    required this.onOrderCreated,
    required this.onGoToAddress,
    required this.onRequestSignIn,
  });

  @override
  State<PatentAdvisorScreen> createState() => _PatentAdvisorScreenState();
}

class _PatentAdvisorScreenState extends State<PatentAdvisorScreen> {
  String _patentTypeId = 'comercial';
  String _communeId = 'providencia';
  final String _activityId = 'cafeteria';
  final _addressCtrl = TextEditingController();
  final _customRubroCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();

  bool _showAdvanced = false;
  bool _uploadingCip = false;
  String? _cipUploadedName;

  // Simple situational questionnaire
  String _hasLocal = 'si_arrendado';
  String _hasSii = 'no';
  bool _handlesFoodOrHealth = false;
  String _hasRecepcion = 'no_se';
  String _applicantType = 'persona_natural';
  String _hasCip = 'no_tengo';
  String _propertyType = 'local_comercial';
  String _nearSchool = 'no_se';
  String _livesAtProperty = 'si';
  String _hasDegree = 'si';

  bool _evaluating = false;
  bool _ordering = false;
  String? _uploadingReqId;

  Map<String, dynamic>? _advisorResult;
  Map<String, dynamic>? _lastOrder;
  String? _checkoutUrl;
  final Map<String, Map<String, dynamic>> _uploadedByReq = {};
  Map<String, dynamic>? _qualificationSummary;

  Future<void> _openExternalUrl(String url) async {
    final uri = Uri.parse(url);
    final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!opened) {
      await launchUrl(uri, mode: LaunchMode.platformDefault);
    }
  }

  @override
  void initState() {
    super.initState();
    _nameCtrl.text = (widget.user?['name'] as String?) ?? '';
    _emailCtrl.text = (widget.user?['email'] as String?) ?? '';
  }

  @override
  void dispose() {
    _addressCtrl.dispose();
    _customRubroCtrl.dispose();
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    super.dispose();
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _pickAndParseCip() async {
    final picked = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'txt'],
      withData: true,
    );
    if (picked == null || picked.files.isEmpty) return;
    final file = picked.files.first;
    final bytes = file.bytes;
    if (bytes == null || bytes.isEmpty) {
      _snack('No pudimos leer el archivo CIP.');
      return;
    }
    setState(() => _uploadingCip = true);
    try {
      final ext = (file.extension ?? '').toLowerCase();
      final isText = ext == 'txt';
      final out = await widget.api.parseDocumentAutofill({
        'fileName': file.name,
        if (isText) 'textContent': utf8.decode(bytes, allowMalformed: true),
        if (!isText) 'contentBase64': base64Encode(bytes),
      });
      if (out['ok'] == true) {
        final f = (out['detectedFields'] as Map<String, dynamic>?) ?? {};
        setState(() {
          _cipUploadedName = file.name;
          if ((f['communeId'] as String?)?.isNotEmpty == true) {
            _communeId = f['communeId'] as String;
          }
          final street = (f['street'] as String?) ?? '';
          final numStr = (f['streetNumber'] as String?) ?? '';
          if (street.isNotEmpty) {
            _addressCtrl.text = '$street $numStr'.trim();
          }
          final cipSt = (f['cipStatus'] as String?) ?? '';
          _hasCip = cipSt == 'prohibido_cip' ? 'si_prohibido' : 'si_permitido';
        });
        _snack('CIP "${file.name}" leído y aplicado automáticamente.');
      }
    } catch (_) {
      setState(() {
        _cipUploadedName = file.name;
        _hasCip = 'si_permitido';
      });
      _snack('CIP adjuntado: ${file.name}');
    } finally {
      if (mounted) setState(() => _uploadingCip = false);
    }
  }

  Future<void> _evaluateFeasibility() async {
    setState(() {
      _evaluating = true;
      _uploadedByReq.clear();
      _qualificationSummary = null;
    });
    try {
      final out = await widget.api.evaluatePatentAdvisor({
        'communeId': _communeId,
        'address': _addressCtrl.text.trim(),
        'patentTypeId': _patentTypeId,
        'activityId': _customRubroCtrl.text.trim().length >= 3 ? 'rubro_personalizado' : _activityId,
        'customRubro': _customRubroCtrl.text.trim(),
        'paidOrderId': _lastOrder?['id'],
        'questionnaire': {
          'hasLocal': _hasLocal,
          'propertyType': _propertyType,
          'applicantType': _applicantType,
          'hasSii': _hasSii,
          'hasRecepcion': _hasRecepcion,
          'hasCip': _hasCip,
          'handlesFoodOrHealth': _handlesFoodOrHealth,
          'nearSchoolOrHospital': _nearSchool,
          'livesAtProperty': _livesAtProperty,
          'hasProfessionalDegree': _hasDegree,
        },
      });
      if (out['ok'] != true) throw Exception(out['error'] ?? 'No se pudo evaluar factibilidad.');
      setState(() => _advisorResult = out);
      if (out['feasible'] == false) {
        _snack('Revisa el motivo por el cual hoy no es factible y la alternativa sugerida.');
      } else if (out['unlocked'] == true) {
        _snack('¡Factible! Checklist IA activo para subir tus PDFs o fotos.');
      } else {
        _snack('¡Tu patente es factible! Desbloquea el revisor IA por \$50.000.');
      }
    } catch (e) {
      _snack(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _evaluating = false);
    }
  }

  Future<void> _unlockAiTool() async {
    if (!_emailCtrl.text.trim().contains('@')) {
      _snack('Ingresa tu correo de contacto para activar la herramienta IA.');
      return;
    }
    setState(() => _ordering = true);
    try {
      final out = await widget.api.createServiceOrder({
        'serviceId': 'carpeta_patente_50k',
        'priceClp': 50000,
        'applicantName': _nameCtrl.text.trim().isNotEmpty ? _nameCtrl.text.trim() : 'Cliente Patente',
        'applicantEmail': _emailCtrl.text.trim(),
        'communeId': _communeId,
        'patentTypeId': _patentTypeId,
        'businessIdea': _customRubroCtrl.text.trim().isNotEmpty ? _customRubroCtrl.text.trim() : _patentTypeId,
        'questionnaire': {
          'hasLocal': _hasLocal,
          'hasSii': _hasSii,
          'handlesFoodOrHealth': _handlesFoodOrHealth,
          'hasRecepcion': _hasRecepcion,
        },
      });
      if (out['ok'] != true) throw Exception(out['error'] ?? 'Error creando solicitud.');
      setState(() {
        _lastOrder = out['order'] as Map<String, dynamic>?;
        _checkoutUrl = out['checkoutUrl'] as String?;
      });
      widget.onOrderCreated();
      if (_checkoutUrl != null && _checkoutUrl!.isNotEmpty) {
        await _openExternalUrl(_checkoutUrl!);
        _snack('Redirigiendo a Mercado Pago (Orden ${_lastOrder?['code'] ?? ''}).');
      } else {
        _snack('Solicitud enviada al administrador (${_lastOrder?['code'] ?? ''}).');
      }
    } catch (e) {
      _snack(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _ordering = false);
    }
  }

  Future<void> _pickAndAuditDoc(Map<String, dynamic> req) async {
    final reqId = req['id'] as String;
    final picked = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'txt'],
      withData: true,
    );
    if (picked == null || picked.files.isEmpty) return;
    final file = picked.files.first;
    final bytes = file.bytes;
    if (bytes == null || bytes.isEmpty) {
      _snack('No pudimos leer el archivo seleccionado.');
      return;
    }

    setState(() => _uploadingReqId = reqId);
    try {
      final ext = (file.extension ?? '').toLowerCase();
      final mime = ext == 'pdf'
          ? 'application/pdf'
          : ext == 'png'
              ? 'image/png'
              : ext == 'txt'
                  ? 'text/plain'
                  : 'image/jpeg';

      final out = await widget.api.auditPatentDocument({
        'requirementId': reqId,
        'requirementTitle': req['title'] ?? '',
        'patentTypeName': _advisorResult?['patentType']?['name'] ?? 'Patente Municipal',
        'communeId': _communeId,
        'fileName': file.name,
        'mimeType': mime,
        'contentBase64': base64Encode(bytes),
        'requirements': _advisorResult?['requirements'] ?? [],
        'uploadedByReq': _uploadedByReq,
        'paidOrderId': _lastOrder?['id'],
      });
      if (out['ok'] != true) throw Exception(out['error'] ?? 'No se pudo revisar el archivo.');
      setState(() {
        _uploadedByReq[reqId] = out;
        if (out['qualificationSummary'] != null) {
          _qualificationSummary = out['qualificationSummary'] as Map<String, dynamic>;
        }
      });
      _snack((out['verdictLabel'] as String?) ?? 'Archivo revisado por IA.');
    } catch (e) {
      _snack(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _uploadingReqId = null);
    }
  }

  Widget _choiceRow(String label, List<(String, String)> options, String current, ValueChanged<String> onSelect) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: kGraphite900)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 7,
            runSpacing: 7,
            children: options.map((opt) {
              final selected = current == opt.$1;
              return ChoiceChip(
                label: Text(opt.$2, style: TextStyle(fontSize: 12.5, color: selected ? kWhite : kGraphite700)),
                selected: selected,
                selectedColor: kGraphite900,
                backgroundColor: kWhite,
                side: BorderSide(color: selected ? kGraphite900 : kBorder),
                onSelected: (_) => setState(() {
                  onSelect(opt.$1);
                  _advisorResult = null;
                }),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final safeCommunes = widget.communes.isNotEmpty
        ? widget.communes
        : [
            {'id': 'providencia', 'name': 'Providencia', 'region': 'Región Metropolitana'},
            {'id': 'concepcion', 'name': 'Concepción', 'region': 'Región del Biobío'},
          ];
    if (!safeCommunes.any((c) => c['id'] == _communeId)) {
      _communeId = safeCommunes.first['id'] as String;
    }

    final safePatents = widget.patentTypes.isNotEmpty
        ? widget.patentTypes
        : [
            {'id': 'comercial', 'shortName': 'Comercial', 'name': 'Patente Comercial'},
            {'id': 'provisoria', 'shortName': 'Provisoria', 'name': 'Patente Provisoria'},
            {'id': 'alcoholes', 'shortName': 'Alcoholes', 'name': 'Patente de Alcoholes'},
            {'id': 'profesional', 'shortName': 'Profesional', 'name': 'Patente Profesional'},
            {'id': 'industrial', 'shortName': 'Industrial', 'name': 'Patente Industrial'},
            {'id': 'mef', 'shortName': 'Microempresa Familiar', 'name': 'Patente MEF'},
          ];

    final res = _advisorResult;
    final reqs = (res?['requirements'] as List?)?.cast<Map<String, dynamic>>() ?? const [];

    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 12, 18, 36),
      children: [
        const StatusPill(label: 'OPCIÓN 2 · ASESORÍA DE PATENTE + IA', tone: 'ok'),
        const SizedBox(height: 10),
        const Text(
          'Elige tu patente y comuna',
          style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: kGraphite900),
        ),
        const SizedBox(height: 4),
        const Text(
          'Responde este cuestionario simple para ver si tu patente es factible. Si lo es, puedes activar el checklist IA que revisa tus PDFs y fotos.',
          style: TextStyle(fontSize: 13.5, color: kGraphite500, height: 1.45),
        ),
        const SizedBox(height: 16),

        // 1. LISTA DE PATENTES EXISTENTES
        const Text('1 · Tipo de patente', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: kCobalt)),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: safePatents.map((pt) {
            final id = pt['id'] as String;
            final sel = _patentTypeId == id;
            return ChoiceChip(
              label: Text(
                (pt['shortName'] as String?) ?? (pt['name'] as String),
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: sel ? kWhite : kGraphite900),
              ),
              selected: sel,
              selectedColor: kCobalt,
              backgroundColor: kSurfaceSoft,
              side: BorderSide(color: sel ? kCobalt : kBorder),
              onSelected: (_) => setState(() {
                _patentTypeId = id;
                _advisorResult = null;
              }),
            );
          }).toList(),
        ),
        const SizedBox(height: 16),

        // 2. COMUNA
        const Text('2 · Comuna (346 comunas de Chile)', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: kCobalt)),
        const SizedBox(height: 6),
        DropdownButtonFormField<String>(
          initialValue: _communeId,
          isExpanded: true,
          items: safeCommunes
              .map((c) => DropdownMenuItem<String>(
                    value: c['id'] as String,
                    child: Text('${c['name']} · ${c['region'] ?? ''}', overflow: TextOverflow.ellipsis),
                  ))
              .toList(),
          onChanged: (v) {
            if (v != null) setState(() => _communeId = v);
          },
        ),
        const SizedBox(height: 12),

        // DIRECCIÓN PARA MAPA SATELITAL GRATUITO + SUBIR CIP
        TextField(
          controller: _addressCtrl,
          decoration: const InputDecoration(
            labelText: 'Dirección del local (para validación satelital gratuita)',
            hintText: 'Ej: Av. Providencia 1234 (opcional si aún no tienes local)',
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: kCobaltSoft.withValues(alpha: 0.55),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: kCobaltBorder),
          ),
          child: Row(
            children: [
              const Icon(Icons.description_outlined, color: kCobalt, size: 22),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _cipUploadedName != null
                          ? 'CIP cargado: $_cipUploadedName'
                          : '¿Ya tienes tu CIP? Súbelo aquí',
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: kGraphite900),
                    ),
                    const Text(
                      'PDF o foto · rellena dirección, comuna y estado CIP automáticamente.',
                      style: TextStyle(fontSize: 11.5, color: kGraphite500),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              OutlinedButton(
                onPressed: _uploadingCip ? null : _pickAndParseCip,
                child: Text(_uploadingCip ? 'Leyendo…' : 'Subir CIP'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),

        // 3. CUESTIONARIO RÁPIDO
        const Text('3 · Cuestionario rápido', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: kCobalt)),
        const SizedBox(height: 10),
        _choiceRow('¿Ya tienes local o lugar?', [
          ('si_arrendado', 'Sí, arrendado'),
          ('si_propio', 'Propio'),
          ('si_comodato', 'Prestado'),
          ('aun_no', 'Aún no tengo'),
        ], _hasLocal, (v) => _hasLocal = v),
        _choiceRow('¿Tienes Inicio de Actividades SII?', [
          ('si', 'Sí tengo'),
          ('no', 'No todavía'),
          ('en_tramite', 'En trámite'),
        ], _hasSii, (v) => _hasSii = v),
        _choiceRow('¿Vendes alimentos o atiendes salud?', [
          ('no', 'No'),
          ('si', 'Sí (alimentos / salud)'),
        ], _handlesFoodOrHealth ? 'si' : 'no', (v) => _handlesFoodOrHealth = v == 'si'),
        _choiceRow('¿El lugar tiene Recepción Definitiva?', [
          ('si', 'Sí tiene'),
          ('no', 'No tiene'),
          ('no_se', 'No lo sé'),
        ], _hasRecepcion, (v) => _hasRecepcion = v),

        if (_patentTypeId == 'alcoholes')
          _choiceRow('¿Está a menos de 100 m de un colegio u hospital?', [
            ('no', 'No (>100 m)'),
            ('si', 'Sí, está cerca'),
            ('no_se', 'No lo sé'),
          ], _nearSchool, (v) => _nearSchool = v),

        if (_patentTypeId == 'mef')
          _choiceRow('¿Vives en la casa/depto y la actividad es inofensiva?', [
            ('si', 'Sí, vivo ahí'),
            ('no', 'No vivo ahí'),
          ], _livesAtProperty, (v) => _livesAtProperty = v),

        if (_patentTypeId == 'profesional')
          _choiceRow('¿Tienes título universitario o técnico superior?', [
            ('si', 'Sí tengo título'),
            ('no', 'No tengo título'),
          ], _hasDegree, (v) => _hasDegree = v),

        // SWITCH OPCIONES AVANZADAS (APAGADO POR DEFECTO)
        Container(
          decoration: BoxDecoration(
            color: kSurfaceSoft,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: kBorder),
          ),
          child: Column(
            children: [
              SwitchListTile.adaptive(
                value: _showAdvanced,
                onChanged: (v) => setState(() => _showAdvanced = v),
                title: const Text(
                  'Opciones avanzadas',
                  style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: kGraphite900),
                ),
                subtitle: const Text(
                  'Rubro exacto, persona natural o sociedad, tipo de inmueble y estado de CIP.',
                  style: TextStyle(fontSize: 12, color: kGraphite500),
                ),
              ),
              if (_showAdvanced)
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
                  child: Column(
                    children: [
                      TextField(
                        controller: _customRubroCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Rubro específico (opcional)',
                          hintText: 'Ej: Cafetería, botillería, barbería...',
                        ),
                      ),
                      const SizedBox(height: 10),
                      DropdownButtonFormField<String>(
                        initialValue: _applicantType,
                        decoration: const InputDecoration(labelText: 'Solicitante'),
                        items: const [
                          DropdownMenuItem(value: 'persona_natural', child: Text('Persona Natural')),
                          DropdownMenuItem(value: 'sociedad', child: Text('Empresa / Sociedad (SpA, EIRL, Ltda.)')),
                        ],
                        onChanged: (v) => setState(() => _applicantType = v ?? 'persona_natural'),
                      ),
                      const SizedBox(height: 10),
                      DropdownButtonFormField<String>(
                        initialValue: _hasCip,
                        decoration: const InputDecoration(labelText: '¿Sabes qué dice el CIP?'),
                        items: const [
                          DropdownMenuItem(value: 'no_tengo', child: Text('Aún no tengo CIP')),
                          DropdownMenuItem(value: 'si_permitido', child: Text('Sí, permite el giro')),
                          DropdownMenuItem(value: 'si_prohibido', child: Text('Sí, dice uso prohibido')),
                        ],
                        onChanged: (v) => setState(() => _hasCip = v ?? 'no_tengo'),
                      ),
                      const SizedBox(height: 10),
                      DropdownButtonFormField<String>(
                        initialValue: _propertyType,
                        decoration: const InputDecoration(labelText: 'Tipo de inmueble'),
                        items: const [
                          DropdownMenuItem(value: 'local_comercial', child: Text('Local comercial')),
                          DropdownMenuItem(value: 'casa_vivienda', child: Text('Casa / vivienda')),
                          DropdownMenuItem(value: 'edificio_condominio', child: Text('Edificio / condominio')),
                          DropdownMenuItem(value: 'galpon_taller', child: Text('Galpón / taller')),
                        ],
                        onChanged: (v) => setState(() => _propertyType = v ?? 'local_comercial'),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: _evaluating ? null : _evaluateFeasibility,
            child: Text(_evaluating ? 'Evaluando factibilidad y mapa satelital…' : 'Validar GRATIS mi patente y mapa satelital →'),
          ),
        ),

        // MAPA SATELITAL + VALIDACIÓN GRATUITA INMEDIATA
        if (res?['geoValidation'] != null)
          SatelliteMapValidationCard(
            geoValidation: Map<String, dynamic>.from(res!['geoValidation'] as Map),
            user: widget.user,
            onRequestSignIn: widget.onRequestSignIn,
          ),

        // VEREDICTO DE FACTIBILIDAD
        if (res != null) ...[
          const SizedBox(height: 20),
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: res['feasible'] == true ? kEmeraldSoft : kRoseSoft,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: res['feasible'] == true ? kEmeraldBorder : kRoseBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                StatusPill(
                  label: res['feasible'] == true ? '✓ SÍ ES FACTIBLE' : '✕ NO ES FACTIBLE HOY',
                  tone: res['statusCode'] == 'FACTIBLE'
                      ? 'ok'
                      : res['feasible'] == true
                          ? 'warn'
                          : 'bad',
                ),
                const SizedBox(height: 8),
                Text(
                  (res['headline'] as String?) ?? '',
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: kGraphite900),
                ),
                const SizedBox(height: 6),
                Text(
                  (res['plainExplanation'] as String?) ?? '',
                  style: const TextStyle(fontSize: 13.5, color: kGraphite700, height: 1.45),
                ),
                const SizedBox(height: 10),
                ...((res['keyFindings'] as List?) ?? []).map(
                  (k) => Padding(
                    padding: const EdgeInsets.only(bottom: 4),
                    child: Text('• $k', style: const TextStyle(fontSize: 13, color: kGraphite700)),
                  ),
                ),
                if (res['feasible'] == false && res['recommendedAlternative'] != null) ...[
                  const SizedBox(height: 12),
                  OutlinedButton(
                    onPressed: () {
                      final alt = res['recommendedAlternative'] as Map<String, dynamic>;
                      if (alt['action'] == 'nueva') {
                        widget.onGoToAddress();
                      } else {
                        setState(() {
                          _patentTypeId = (alt['patentTypeId'] as String?) ?? 'comercial';
                          _advisorResult = null;
                        });
                      }
                    },
                    child: Text('Probar alternativa: ${res['recommendedAlternative']['title']} →'),
                  ),
                ],
              ],
            ),
          ),

          // SI ES FACTIBLE PERO NO PAGADO -> OFRECER DESBLOQUEO HERRAMIENTA IA ($50.000)
          if (res['feasible'] == true && res['unlocked'] != true) ...[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: kCobaltBorder),
                gradient: const LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [kSurfaceSoft, kCobaltSoft, kEmeraldSoft],
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const StatusPill(label: 'SE ACTIVA DESPUÉS DEL PAGO · \$50.000', tone: 'info'),
                  const SizedBox(height: 10),
                  Text(
                    'Desbloquea el Checklist IA (${res['totalRequirements']} documentos)',
                    style: const TextStyle(fontSize: 17.5, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    (res['paywallMessage'] as String?) ?? '',
                    style: const TextStyle(fontSize: 13.5, color: kGraphite700, height: 1.45),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _nameCtrl,
                    decoration: const InputDecoration(labelText: 'Tu nombre completo *'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(labelText: 'Correo de contacto *'),
                  ),
                  const SizedBox(height: 14),
                  if (_lastOrder != null) ...[
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Text(
                        '✓ Orden ${_lastOrder!['code']} generada. Completa el pago para activar el checklist IA.',
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: kCobalt),
                      ),
                    ),
                    if (_checkoutUrl != null && _checkoutUrl!.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: SizedBox(
                          width: double.infinity,
                          child: ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(backgroundColor: kCobalt),
                            onPressed: () => _openExternalUrl(_checkoutUrl!),
                            icon: const Icon(Icons.payment_rounded, size: 18),
                            label: const Text('Abrir pago en Mercado Pago (\$50.000) →'),
                          ),
                        ),
                      ),
                  ],
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: _ordering ? null : _unlockAiTool,
                      icon: const Icon(Icons.payment_rounded, size: 18),
                      label: Text(_ordering ? 'Abriendo Mercado Pago…' : 'Pagar \$50.000 con Mercado Pago y activar IA →'),
                    ),
                  ),
                ],
              ),
            ),
          ],

          // HERRAMIENTA IA DESBLOQUEADA: CHECKLIST EN VIVO CON PDF O FOTO
          if (res['feasible'] == true && res['unlocked'] == true) ...[
            const SizedBox(height: 20),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Checklist IA de Documentos',
                  style: TextStyle(fontSize: 17.5, fontWeight: FontWeight.w700),
                ),
                StatusPill(
                  label: (_qualificationSummary?['overallLabel'] as String?) ??
                      '${_uploadedByReq.length}/${reqs.length} revisados',
                  tone: _qualificationSummary?['overallCode'] == 'CALIFICA_LISTA'
                      ? 'ok'
                      : _qualificationSummary?['overallCode'] == 'NO_CALIFICA'
                          ? 'bad'
                          : 'info',
                ),
              ],
            ),
            const SizedBox(height: 8),
            LinearProgressIndicator(
              value: ((_qualificationSummary?['completionPct'] as num?)?.toDouble() ?? 0) / 100.0,
              minHeight: 7,
              borderRadius: BorderRadius.circular(999),
              backgroundColor: kMutedBg,
              color: kEmerald,
            ),
            const SizedBox(height: 14),
            ...reqs.asMap().entries.map((entry) {
              final idx = entry.key;
              final r = entry.value;
              final reqId = r['id'] as String;
              final up = _uploadedByReq[reqId];
              final status = up?['status'] as String?;
              final isBusy = _uploadingReqId == reqId;

              IconData icon = Icons.radio_button_unchecked_rounded;
              Color iconColor = kGraphite500;
              Color bg = kWhite;
              Color bdr = kBorder;
              if (status == 'APROBADO') {
                icon = Icons.check_circle_rounded;
                iconColor = kEmerald;
                bg = kEmeraldSoft.withValues(alpha: 0.55);
                bdr = kEmeraldBorder;
              } else if (status == 'NO_CALIFICA') {
                icon = Icons.cancel_rounded;
                iconColor = kRose;
                bg = kRoseSoft.withValues(alpha: 0.65);
                bdr = kRoseBorder;
              } else if (status == 'OBSERVADO') {
                icon = Icons.warning_amber_rounded;
                iconColor = kAmber;
                bg = kAmberSoft.withValues(alpha: 0.7);
                bdr = kAmberBorder;
              }

              return Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: bg,
                  borderRadius: BorderRadius.circular(13),
                  border: Border.all(color: bdr),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(icon, color: iconColor, size: 22),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '#${idx + 1} · ${r['title']}',
                                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                (r['plainWhatIsIt'] as String?) ?? '',
                                style: const TextStyle(fontSize: 12.5, color: kGraphite700, height: 1.4),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    if (up != null) ...[
                      const SizedBox(height: 10),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: kWhite,
                          borderRadius: BorderRadius.circular(9),
                          border: Border.all(color: kBorder),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${up['fileFormat'] ?? 'Archivo'}: ${up['fileName'] ?? ''}',
                              style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              (up['plainVerdict'] as String?) ?? '',
                              style: const TextStyle(fontSize: 12.5, color: kGraphite700),
                            ),
                            if ((up['whyNotOk'] as String?)?.isNotEmpty == true) ...[
                              const SizedBox(height: 4),
                              Text(
                                'Por qué no está bien: ${up['whyNotOk']}',
                                style: const TextStyle(fontSize: 12, color: kRose, fontWeight: FontWeight.w600),
                              ),
                            ],
                            if ((up['howToFix'] as String?)?.isNotEmpty == true) ...[
                              const SizedBox(height: 3),
                              Text(
                                'Cómo corregirlo: ${up['howToFix']}',
                                style: const TextStyle(fontSize: 12, color: kEmerald, fontWeight: FontWeight.w600),
                              ),
                            ],
                            if ((up['fileUrl'] as String?)?.isNotEmpty == true) ...[
                              const SizedBox(height: 6),
                              Row(
                                children: [
                                  TextButton.icon(
                                    onPressed: () => launchUrl(
                                      Uri.parse(widget.api.buildFileUrl(up['fileUrl'] as String)),
                                      mode: LaunchMode.externalApplication,
                                    ),
                                    icon: const Icon(Icons.visibility_rounded, size: 16),
                                    label: const Text('Ver archivo'),
                                  ),
                                  TextButton.icon(
                                    onPressed: () => launchUrl(
                                      Uri.parse(widget.api.buildFileUrl(up['fileUrl'] as String, download: true)),
                                      mode: LaunchMode.externalApplication,
                                    ),
                                    icon: const Icon(Icons.download_rounded, size: 16),
                                    label: const Text('Descargar'),
                                  ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                    const SizedBox(height: 10),
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton.icon(
                        onPressed: isBusy ? null : () => _pickAndAuditDoc(r),
                        icon: Icon(isBusy ? Icons.hourglass_top_rounded : Icons.upload_file_rounded, size: 18),
                        label: Text(isBusy
                            ? 'Revisando con IA…'
                            : up != null
                                ? 'Subir archivo corregido (PDF o foto)'
                                : 'Subir PDF o foto para visto bueno IA'),
                      ),
                    ),
                  ],
                ),
              );
            }),
          ],
        ],
      ],
    );
  }
}
