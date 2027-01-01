import 'dart:convert';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/localcheck_api.dart';
import '../theme/localcheck_theme.dart';
import '../widgets/satellite_map_card.dart';

class AddressCheckScreen extends StatefulWidget {
  final LocalCheckApi api;
  final List<Map<String, dynamic>> communes;
  final List<Map<String, dynamic>> activities;
  final Map<String, dynamic>? user;
  final VoidCallback onOrderCreated;
  final VoidCallback onOpenReports;
  final VoidCallback onRequestSignIn;

  const AddressCheckScreen({
    super.key,
    required this.api,
    required this.communes,
    required this.activities,
    required this.user,
    required this.onOrderCreated,
    required this.onOpenReports,
    required this.onRequestSignIn,
  });

  @override
  State<AddressCheckScreen> createState() => _AddressCheckScreenState();
}

class _AddressCheckScreenState extends State<AddressCheckScreen> {
  final _streetCtrl = TextEditingController();
  final _numberCtrl = TextEditingController();
  final _customRubroCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _rutCtrl = TextEditingController();
  final _rolCtrl = TextEditingController();

  String _communeId = 'providencia';
  String _activityId = 'cafeteria';
  String _propertyType = 'Local comercial';
  String _cipStatus = 'no_aportado';
  bool _showAdvanced = false;
  bool _uploadingCip = false;
  String? _cipUploadedName;
  bool _loading = false;
  bool _ordering = false;

  Map<String, dynamic>? _evalResponse;
  Map<String, dynamic>? _createdOrder;
  String? _checkoutUrl;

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
    _emailCtrl.text = (widget.user?['email'] as String?) ?? '';
    _nameCtrl.text = (widget.user?['name'] as String?) ?? '';
    _phoneCtrl.text = (widget.user?['phone'] as String?) ?? '';
  }

  @override
  void dispose() {
    _streetCtrl.dispose();
    _numberCtrl.dispose();
    _customRubroCtrl.dispose();
    _emailCtrl.dispose();
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _rutCtrl.dispose();
    _rolCtrl.dispose();
    super.dispose();
  }

  bool get _isAdminFree => widget.user?['unlimitedFreeAccess'] == true;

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
          if ((f['street'] as String?)?.isNotEmpty == true) {
            _streetCtrl.text = f['street'] as String;
          }
          if ((f['streetNumber'] as String?)?.isNotEmpty == true) {
            _numberCtrl.text = f['streetNumber'] as String;
          }
          if ((f['rolSii'] as String?)?.isNotEmpty == true) {
            _rolCtrl.text = f['rolSii'] as String;
          }
          if ((f['rut'] as String?)?.isNotEmpty == true) {
            _rutCtrl.text = f['rut'] as String;
          }
          if ((f['cipStatus'] as String?)?.isNotEmpty == true) {
            _cipStatus = f['cipStatus'] as String;
          } else {
            _cipStatus = 'permitido_cip';
          }
        });
        _snack('CIP "${file.name}" leído y aplicado automáticamente.');
      } else {
        _snack((out['error'] as String?) ?? 'CIP adjuntado para evaluación.');
      }
    } catch (e) {
      _snack('CIP adjuntado: ${file.name}');
      setState(() => _cipUploadedName = file.name);
    } finally {
      if (mounted) setState(() => _uploadingCip = false);
    }
  }

  Future<void> _runEvaluation() async {
    if (_streetCtrl.text.trim().length < 3) {
      _snack('Escribe la calle o avenida para evaluar la dirección.');
      return;
    }
    setState(() {
      _loading = true;
      _createdOrder = null;
    });
    try {
      final out = await widget.api.evaluateAddress({
        'communeId': _communeId,
        'street': _streetCtrl.text.trim(),
        'streetNumber': _numberCtrl.text.trim(),
        'activityIds': [_activityId],
        'customRubro': _customRubroCtrl.text.trim(),
        'propertyType': _propertyType,
        'cipStatus': _cipStatus,
        'rolSii': _rolCtrl.text.trim(),
        'fetchLiveContext': true,
      });
      if (out['ok'] != true) {
        throw Exception(out['error'] ?? 'Error al evaluar la dirección.');
      }
      setState(() => _evalResponse = out);
      if (out['unlocked'] == true) {
        _snack('Mapa satelital + informe completo generado (Admin Gratis).');
      } else {
        _snack('Validación satelital gratuita lista. Puedes solicitar el informe oficial (\$50.000) abajo.');
      }
    } catch (e) {
      _snack(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _createOrderAndNotifyAdmin() async {
    if (!_emailCtrl.text.trim().contains('@')) {
      _snack('Ingresa un correo de contacto válido.');
      return;
    }
    setState(() => _ordering = true);
    try {
      final address = '${_streetCtrl.text.trim()} ${_numberCtrl.text.trim()}'.trim();
      final out = await widget.api.createServiceOrder({
        'serviceId': 'evaluacion_domicilio_50k',
        'priceClp': 50000,
        'applicantName': _nameCtrl.text.trim().isNotEmpty ? _nameCtrl.text.trim() : 'Cliente App',
        'applicantEmail': _emailCtrl.text.trim(),
        'applicantPhone': _phoneCtrl.text.trim(),
        'applicantRut': _rutCtrl.text.trim(),
        'rolSii': _rolCtrl.text.trim(),
        'communeId': _communeId,
        'address': address,
        'businessIdea': _customRubroCtrl.text.trim().isNotEmpty ? _customRubroCtrl.text.trim() : _activityId,
        'hasCipAlready': _cipStatus == 'permitido_cip' || _cipStatus == 'condicionado_cip',
      });
      if (out['ok'] != true) throw Exception(out['error'] ?? 'No se pudo registrar la solicitud.');
      setState(() {
        _createdOrder = out['order'] as Map<String, dynamic>?;
        _checkoutUrl = out['checkoutUrl'] as String?;
      });
      widget.onOrderCreated();
      if (_checkoutUrl != null && _checkoutUrl!.isNotEmpty) {
        await _openExternalUrl(_checkoutUrl!);
        _snack('Redirigiendo a Mercado Pago (Orden ${_createdOrder?['code'] ?? ''}).');
      } else {
        _snack('Solicitud registrada (${_createdOrder?['code'] ?? ''}).');
      }
    } catch (e) {
      _snack(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _ordering = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final safeCommunes = widget.communes.isNotEmpty
        ? widget.communes
        : [
            {'id': 'providencia', 'name': 'Providencia', 'region': 'Región Metropolitana'},
            {'id': 'las_condes', 'name': 'Las Condes', 'region': 'Región Metropolitana'},
            {'id': 'santiago', 'name': 'Santiago', 'region': 'Región Metropolitana'},
          ];
    if (!safeCommunes.any((c) => c['id'] == _communeId)) {
      _communeId = safeCommunes.first['id'] as String;
    }

    final safeActs = widget.activities.isNotEmpty
        ? widget.activities
        : [
            {'id': 'cafeteria', 'name': 'Cafetería o salón de té'},
            {'id': 'restaurante', 'name': 'Restaurante comercial'},
            {'id': 'minimarket', 'name': 'Minimarket / almacén'},
          ];
    if (!safeActs.any((a) => a['id'] == _activityId)) {
      _activityId = safeActs.first['id'] as String;
    }

    final timeline = _evalResponse?['timeline'] as Map<String, dynamic>?;
    final passport = _evalResponse?['passport'] as Map<String, dynamic>?;

    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 12, 18, 36),
      children: [
        const StatusPill(label: 'OPCIÓN 1 · REVISAR UNA DIRECCIÓN', tone: 'info'),
        const SizedBox(height: 10),
        const Text(
          'Ingresa la dirección de tu local',
          style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: kGraphite900),
        ),
        const SizedBox(height: 4),
        const Text(
          'Solo te pedimos los datos esenciales. Te mostramos el plazo exacto y al confirmarse el pago verás el informe verificado dentro de Mis Informes.',
          style: TextStyle(fontSize: 13.5, color: kGraphite500, height: 1.45),
        ),
        const SizedBox(height: 18),

        // COMUNA
        const Text('Comuna (346 comunas de Chile)', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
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
        const SizedBox(height: 14),

        // CALLE Y NÚMERO
        Row(
          children: [
            Expanded(
              flex: 3,
              child: TextField(
                controller: _streetCtrl,
                decoration: const InputDecoration(
                  labelText: 'Calle o avenida *',
                  hintText: 'Ej: Av. Providencia',
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              flex: 1,
              child: TextField(
                controller: _numberCtrl,
                decoration: const InputDecoration(
                  labelText: 'N°',
                  hintText: '1234',
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),

        // RUBRO
        const Text('¿Qué negocio quieres instalar?', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
        const SizedBox(height: 6),
        DropdownButtonFormField<String>(
          initialValue: _activityId,
          isExpanded: true,
          items: safeActs
              .map((a) => DropdownMenuItem<String>(
                    value: a['id'] as String,
                    child: Text(a['name'] as String, overflow: TextOverflow.ellipsis),
                  ))
              .toList(),
          onChanged: (v) {
            if (v != null) setState(() => _activityId = v);
          },
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _customRubroCtrl,
          decoration: const InputDecoration(
            labelText: 'O escríbelo con tus palabras (opcional)',
            hintText: 'Ej: Cafetería con pastelería, taller...',
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _emailCtrl,
          keyboardType: TextInputType.emailAddress,
          decoration: const InputDecoration(
            labelText: 'Correo de contacto para tu informe *',
            hintText: 'tu@correo.cl',
          ),
        ),
        const SizedBox(height: 12),

        // SUBIR CIP DIRECTO (SI YA LO TIENE)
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
                      'PDF o foto · rellena dirección, comuna y Rol SII al instante.',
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
        const SizedBox(height: 12),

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
                  'Agrega nombre, WhatsApp, RUT, Rol SII, tipo de inmueble o estado de CIP.',
                  style: TextStyle(fontSize: 12, color: kGraphite500),
                ),
              ),
              if (_showAdvanced)
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
                  child: Column(
                    children: [
                      TextField(
                        controller: _nameCtrl,
                        decoration: const InputDecoration(labelText: 'Tu nombre completo'),
                      ),
                      const SizedBox(height: 10),
                      TextField(
                        controller: _phoneCtrl,
                        keyboardType: TextInputType.phone,
                        decoration: const InputDecoration(labelText: 'Teléfono / WhatsApp', hintText: '+56 9 ...'),
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _rutCtrl,
                              decoration: const InputDecoration(labelText: 'RUT', hintText: '12.345.678-9'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: TextField(
                              controller: _rolCtrl,
                              decoration: const InputDecoration(labelText: 'Rol SII', hintText: '1245-12'),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      DropdownButtonFormField<String>(
                        initialValue: _propertyType,
                        decoration: const InputDecoration(labelText: 'Tipo de inmueble'),
                        items: const [
                          DropdownMenuItem(value: 'Local comercial', child: Text('Local comercial')),
                          DropdownMenuItem(value: 'Casa', child: Text('Casa')),
                          DropdownMenuItem(value: 'Oficina', child: Text('Oficina')),
                          DropdownMenuItem(value: 'Galpón / Bodega', child: Text('Galpón / Bodega')),
                        ],
                        onChanged: (v) => setState(() => _propertyType = v ?? 'Local comercial'),
                      ),
                      const SizedBox(height: 10),
                      DropdownButtonFormField<String>(
                        initialValue: _cipStatus,
                        decoration: const InputDecoration(labelText: '¿Ya tienes el CIP?'),
                        items: const [
                          DropdownMenuItem(value: 'no_aportado', child: Text('No lo tengo (pedirlo a la DOM)')),
                          DropdownMenuItem(value: 'permitido_cip', child: Text('Sí, dice permitido')),
                          DropdownMenuItem(value: 'condicionado_cip', child: Text('Sí, dice condicionado')),
                          DropdownMenuItem(value: 'prohibido_cip', child: Text('Sí, dice prohibido')),
                        ],
                        onChanged: (v) => setState(() => _cipStatus = v ?? 'no_aportado'),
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
            onPressed: _loading ? null : _runEvaluation,
            child: Text(_loading
                ? 'Escaneando mapa satelital y normativa…'
                : _isAdminFree
                    ? 'Validar en mapa satelital + Informe Admin Gratis →'
                    : 'Validar GRATIS en mapa satelital ahora →'),
          ),
        ),

        // VALIDACIÓN SATELITAL GRATUITA INMEDIATA (SIEMPRE VISIBLE AL INSTANTE)
        if (_evalResponse?['geoValidation'] != null)
          SatelliteMapValidationCard(
            geoValidation: Map<String, dynamic>.from(_evalResponse!['geoValidation'] as Map),
            user: widget.user,
            onRequestSignIn: widget.onRequestSignIn,
          ),

        // RESPUESTA PAYWALL SUAVE + PLAZO ESTIMADO + ENVÍO AL ADMIN
        if (_evalResponse != null && _evalResponse!['unlocked'] == false) ...[
          const SizedBox(height: 20),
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
                const StatusPill(label: 'INFORME FINAL TRAS CONFIRMAR EL PAGO', tone: 'warn'),
                const SizedBox(height: 10),
                const Text(
                  'Evaluación Verificada de Dirección — \$50.000',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: kGraphite900),
                ),
                const SizedBox(height: 6),
                Text(
                  (_evalResponse!['paywallMessage'] as String?) ?? '',
                  style: const TextStyle(fontSize: 13.5, color: kGraphite700, height: 1.45),
                ),
                if (timeline != null) ...[
                  const SizedBox(height: 12),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: kEmeraldSoft,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: kEmeraldBorder),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'PLAZO ESTIMADO: ${(timeline['daysLabel'] ?? '').toString().toUpperCase()}',
                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF047857)),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          (timeline['clientPromise'] as String?) ?? '',
                          style: const TextStyle(fontSize: 13, color: Color(0xFF064E3B), fontWeight: FontWeight.w500),
                        ),
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 14),
                if (_createdOrder != null) ...[
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: kWhite,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: kCobaltBorder),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '✓ Solicitud enviada al equipo · Código ${_createdOrder!['code']}',
                          style: const TextStyle(fontWeight: FontWeight.w700, color: kCobalt),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Cuando se confirme tu pago y recibamos los antecedentes oficiales, tu informe aparecerá listo en Mis Informes.',
                          style: TextStyle(fontSize: 12.5, color: kGraphite700),
                        ),
                        const SizedBox(height: 10),
                        if (_checkoutUrl != null && _checkoutUrl!.isNotEmpty) ...[
                          SizedBox(
                            width: double.infinity,
                            child: ElevatedButton.icon(
                              style: ElevatedButton.styleFrom(backgroundColor: kCobalt),
                              onPressed: () => _openExternalUrl(_checkoutUrl!),
                              icon: const Icon(Icons.payment_rounded, size: 18),
                              label: const Text('Abrir pago en Mercado Pago (\$50.000) →'),
                            ),
                          ),
                          const SizedBox(height: 8),
                        ],
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton.icon(
                                onPressed: () => _openExternalUrl(
                                  'https://wa.me/56944532346?text=${Uri.encodeComponent('Hola LOCALCHECK, quiero confirmar mi orden ${_createdOrder!['code']} (\$50.000).')}',
                                ),
                                icon: const Icon(Icons.chat_rounded, size: 16),
                                label: const Text('Confirmar WhatsApp'),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: ElevatedButton(
                                onPressed: widget.onOpenReports,
                                child: const Text('Ver Mis Informes'),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ] else ...[
                  if (!_emailCtrl.text.trim().contains('@')) ...[
                    TextField(
                      controller: _emailCtrl,
                      keyboardType: TextInputType.emailAddress,
                      decoration: const InputDecoration(
                        labelText: 'Tu correo para recibir comprobante e informe *',
                        hintText: 'tu@correo.cl',
                        fillColor: kWhite,
                      ),
                    ),
                    const SizedBox(height: 10),
                  ],
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: _ordering ? null : _createOrderAndNotifyAdmin,
                      icon: const Icon(Icons.payment_rounded, size: 18),
                      label: Text(_ordering ? 'Abriendo Mercado Pago…' : 'Pagar \$50.000 con Mercado Pago →'),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],

        // RESULTADO INMEDIATO (ADMIN GRATIS O YA DESBLOQUEADO)
        if (passport != null) ...[
          const SizedBox(height: 20),
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: kEmeraldSoft,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: kEmeraldBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                StatusPill(
                  label: (passport['overallStatus'] as String?) ?? 'EVALUADO',
                  tone: passport['overallStatus'] == 'FAVORABLE'
                      ? 'ok'
                      : passport['overallStatus'] == 'INCOMPATIBLE'
                          ? 'bad'
                          : 'warn',
                ),
                const SizedBox(height: 8),
                Text(
                  '${passport['property']?['address'] ?? ''} · ${passport['property']?['communeName'] ?? ''}',
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 6),
                Text(
                  (passport['overallStatusLabel'] as String?) ?? '',
                  style: const TextStyle(fontSize: 13.5, color: kGraphite700),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}
