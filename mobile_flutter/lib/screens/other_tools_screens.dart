import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/localcheck_api.dart';
import '../theme/localcheck_theme.dart';

class EmprendeSiiScreen extends StatefulWidget {
  final LocalCheckApi api;
  final Map<String, dynamic>? user;

  const EmprendeSiiScreen({super.key, required this.api, required this.user});

  @override
  State<EmprendeSiiScreen> createState() => _EmprendeSiiScreenState();
}

class _EmprendeSiiScreenState extends State<EmprendeSiiScreen> {
  final _ideaCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  String _hasSiiKey = 'no';
  bool _worksFromHome = false;
  bool _loading = false;
  Map<String, dynamic>? _proposal;
  Map<String, dynamic>? _order;

  @override
  void initState() {
    super.initState();
    _nameCtrl.text = (widget.user?['name'] as String?) ?? '';
    _emailCtrl.text = (widget.user?['email'] as String?) ?? '';
  }

  @override
  void dispose() {
    _ideaCtrl.dispose();
    _emailCtrl.dispose();
    _nameCtrl.dispose();
    super.dispose();
  }

  Future<void> _generate() async {
    if (_ideaCtrl.text.trim().length < 3) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Cuéntanos brevemente tu idea de negocio.')),
      );
      return;
    }
    setState(() => _loading = true);
    try {
      final out = await widget.api.generateEmprendeProposal({
        'businessIdea': _ideaCtrl.text.trim(),
        'hasSiiKey': _hasSiiKey,
        'worksFromHome': _worksFromHome,
      });
      if (out['ok'] == true && mounted) setState(() => _proposal = out);
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _order100k() async {
    if (!_emailCtrl.text.trim().contains('@')) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Ingresa tu correo de contacto para solicitar el paquete.')),
      );
      return;
    }
    setState(() => _loading = true);
    try {
      final out = await widget.api.createServiceOrder({
        'serviceId': 'inicio_actividades_100k',
        'priceClp': 100000,
        'applicantName': _nameCtrl.text.trim().isNotEmpty ? _nameCtrl.text.trim() : 'Emprendedor',
        'applicantEmail': _emailCtrl.text.trim(),
        'businessIdea': _ideaCtrl.text.trim(),
        'hasSiiKey': _hasSiiKey,
      });
      if (out['ok'] == true && mounted) {
        setState(() => _order = out['order'] as Map<String, dynamic>?);
        final url = out['checkoutUrl'] as String?;
        if (url != null && url.isNotEmpty) {
          await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
        }
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 12, 18, 36),
      children: [
        const StatusPill(label: 'PAQUETE INICIO DE ACTIVIDADES SII · \$100.000', tone: 'info'),
        const SizedBox(height: 10),
        const Text('Inicio de Actividades SII', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
        const SizedBox(height: 4),
        const Text(
          'Te recomendamos la mejor categoría y régimen tributario en palabras simples. Si no tienes Clave del SII, también te la creamos dentro del mismo valor.',
          style: TextStyle(fontSize: 13.5, color: kGraphite500, height: 1.45),
        ),
        const SizedBox(height: 16),
        TextField(
          controller: _ideaCtrl,
          decoration: const InputDecoration(
            labelText: '¿Cuál es tu idea de negocio? *',
            hintText: 'Ej: Cafetería, tienda online, servicios profesionales...',
          ),
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          initialValue: _hasSiiKey,
          decoration: const InputDecoration(labelText: '¿Tienes Clave Tributaria del SII?'),
          items: const [
            DropdownMenuItem(value: 'si', child: Text('Sí, ya tengo clave del SII')),
            DropdownMenuItem(value: 'no', child: Text('No tengo (incluir creación gratis en los \$100.000)')),
          ],
          onChanged: (v) => setState(() => _hasSiiKey = v ?? 'no'),
        ),
        const SizedBox(height: 8),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Opero desde mi casa o departamento', style: TextStyle(fontSize: 13.5)),
          value: _worksFromHome,
          onChanged: (v) => setState(() => _worksFromHome = v),
        ),
        const SizedBox(height: 8),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: _loading ? null : _generate,
            child: Text(_loading ? 'Analizando…' : 'Generar propuesta tributaria →'),
          ),
        ),
        if (_proposal != null) ...[
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: kCobaltSoft,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: kCobaltBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  (_proposal!['recommendedCategory'] as String?) ?? 'Propuesta lista (\$100.000)',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 6),
                Text(
                  (_proposal!['paywallMessage'] as String?) ??
                      (_proposal!['recommendedRegime'] as String?) ??
                      '',
                  style: const TextStyle(fontSize: 13, color: kGraphite700),
                ),
                const SizedBox(height: 12),
                TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Tu nombre')),
                const SizedBox(height: 8),
                TextField(controller: _emailCtrl, decoration: const InputDecoration(labelText: 'Tu correo *')),
                const SizedBox(height: 12),
                if (_order != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text(
                      '✓ Orden ${_order!['code']} enviada al administrador.',
                      style: const TextStyle(fontWeight: FontWeight.w700, color: kEmerald),
                    ),
                  ),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: _loading ? null : _order100k,
                    child: const Text('Solicitar Paquete Inicio SII (\$100.000) →'),
                  ),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class PlansServicesScreen extends StatelessWidget {
  final List<Map<String, dynamic>> plans;
  final ValueChanged<String> onSelectPlan;

  const PlansServicesScreen({super.key, required this.plans, required this.onSelectPlan});

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 12, 18, 36),
      children: [
        const StatusPill(label: 'PLANES Y SERVICIOS LOCALCHECK', tone: 'info'),
        const SizedBox(height: 10),
        const Text('Elige solo lo que necesitas', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
        const SizedBox(height: 4),
        const Text(
          'Precios claros en pesos chilenos acorde a cada trámite o plan mensual.',
          style: TextStyle(fontSize: 13.5, color: kGraphite500),
        ),
        const SizedBox(height: 16),
        ...plans.map((p) {
          final hi = p['highlighted'] == true;
          final features = ((p['features'] as List?) ?? []).cast<String>();
          return Container(
            margin: const EdgeInsets.only(bottom: 14),
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: hi ? kCobaltSoft.withValues(alpha: 0.65) : kWhite,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: hi ? kCobaltBorder : kBorder, width: hi ? 1.5 : 1),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      (p['tag'] as String?) ?? '',
                      style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: kCobalt),
                    ),
                    if ((p['badge'] as String?) != null) StatusPill(label: p['badge'] as String, tone: 'ok'),
                  ],
                ),
                const SizedBox(height: 6),
                Text((p['name'] as String?) ?? '', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                const SizedBox(height: 4),
                Text(
                  '${p['priceFormatted'] ?? ''} · ${p['cadence'] ?? ''}',
                  style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: kGraphite900),
                ),
                const SizedBox(height: 6),
                Text((p['target'] as String?) ?? '', style: const TextStyle(fontSize: 12.5, color: kGraphite500)),
                const SizedBox(height: 10),
                ...features.map(
                  (f) => Padding(
                    padding: const EdgeInsets.only(bottom: 4),
                    child: Text('✓ $f', style: const TextStyle(fontSize: 12.5, color: kGraphite700)),
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: () => onSelectPlan((p['id'] as String?) ?? ''),
                    child: const Text('Seleccionar →'),
                  ),
                ),
              ],
            ),
          );
        }),
      ],
    );
  }
}

class GlossaryScreen extends StatefulWidget {
  final List<Map<String, dynamic>> categories;

  const GlossaryScreen({super.key, required this.categories});

  @override
  State<GlossaryScreen> createState() => _GlossaryScreenState();
}

class _GlossaryScreenState extends State<GlossaryScreen> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final q = _query.trim().toLowerCase();
    final filtered = <Map<String, dynamic>>[];
    for (final cat in widget.categories) {
      final terms = ((cat['terms'] as List?) ?? []).cast<Map<String, dynamic>>();
      for (final t in terms) {
        final hay = '${t['term']} ${t['aka'] ?? ''} ${t['simple']} ${cat['name']}'.toLowerCase();
        if (q.isEmpty || hay.contains(q)) {
          filtered.add({...t, '_cat': cat['name']});
        }
      }
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 12, 18, 36),
      children: [
        const StatusPill(label: 'GLOSARIO EN ESPAÑOL SENCILLO', tone: 'info'),
        const SizedBox(height: 10),
        const Text('Diccionario de trámites', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
        const SizedBox(height: 10),
        TextField(
          decoration: const InputDecoration(
            prefixIcon: Icon(Icons.search_rounded),
            hintText: 'Buscar sigla o concepto (ej: CIP, SEREMI, MEF, TE1)...',
          ),
          onChanged: (v) => setState(() => _query = v),
        ),
        const SizedBox(height: 14),
        ...filtered.map(
          (t) => Container(
            margin: const EdgeInsets.only(bottom: 10),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: kWhite,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: kBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text((t['_cat'] as String?) ?? '', style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: kCobalt)),
                const SizedBox(height: 3),
                Text((t['term'] as String?) ?? '', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                const SizedBox(height: 5),
                Text((t['simple'] as String?) ?? '', style: const TextStyle(fontSize: 13, color: kGraphite700, height: 1.45)),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class AccountScreen extends StatefulWidget {
  final Map<String, dynamic>? user;
  final VoidCallback onGoogleSignIn;
  final VoidCallback onAppleSignIn;
  final Future<void> Function(String email, String password, bool isRegister, String name) onEmailAuth;
  final VoidCallback onLogout;
  final Future<void> Function() onDeleteAccount;

  const AccountScreen({
    super.key,
    required this.user,
    required this.onGoogleSignIn,
    required this.onAppleSignIn,
    required this.onEmailAuth,
    required this.onLogout,
    required this.onDeleteAccount,
  });

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  bool _registerMode = false;
  bool _busy = false;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final u = widget.user;
    if (u != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 36),
        children: [
          const StatusPill(label: 'MI CUENTA', tone: 'ok'),
          const SizedBox(height: 12),
          Text((u['name'] as String?) ?? 'Usuario', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
          Text((u['email'] as String?) ?? '', style: const TextStyle(fontSize: 14, color: kGraphite500)),
          const SizedBox(height: 8),
          StatusPill(
            label: (u['planName'] as String?) ?? 'Pago por servicio',
            tone: u['unlimitedFreeAccess'] == true ? 'ok' : 'info',
          ),
          const SizedBox(height: 20),
          OutlinedButton.icon(
            onPressed: widget.onLogout,
            icon: const Icon(Icons.logout_rounded),
            label: const Text('Cerrar sesión'),
          ),
          const SizedBox(height: 28),
          const Divider(),
          const SizedBox(height: 12),
          TextButton.icon(
            style: TextButton.styleFrom(foregroundColor: kRose),
            onPressed: () async {
              final ok = await showDialog<bool>(
                context: context,
                builder: (ctx) => AlertDialog(
                  title: const Text('Eliminar mi cuenta'),
                  content: const Text('Esta acción elimina permanentemente tu cuenta y datos asociados.'),
                  actions: [
                    TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancelar')),
                    TextButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Eliminar', style: TextStyle(color: kRose))),
                  ],
                ),
              );
              if (ok == true) await widget.onDeleteAccount();
            },
            icon: const Icon(Icons.delete_forever_rounded),
            label: const Text('Eliminar mi cuenta permanentemente'),
          ),
        ],
      );
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 12, 18, 36),
      children: [
        const StatusPill(label: 'INICIAR SESIÓN O CREAR CUENTA', tone: 'info'),
        const SizedBox(height: 10),
        Text(_registerMode ? 'Crear cuenta en LOCALCHECK' : 'Bienvenido a LOCALCHECK', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
        const SizedBox(height: 16),
        OutlinedButton.icon(
          onPressed: widget.onGoogleSignIn,
          icon: const Icon(Icons.g_mobiledata_rounded, size: 24),
          label: const Text('Continuar con Google'),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: widget.onAppleSignIn,
          icon: const Icon(Icons.apple_rounded, size: 20),
          label: const Text('Continuar con Apple'),
        ),
        const SizedBox(height: 16),
        const Divider(),
        const SizedBox(height: 16),
        if (_registerMode) ...[
          TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Tu nombre')),
          const SizedBox(height: 10),
        ],
        TextField(controller: _emailCtrl, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Correo electrónico')),
        const SizedBox(height: 10),
        TextField(controller: _passCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Contraseña')),
        const SizedBox(height: 14),
        ElevatedButton(
          onPressed: _busy
              ? null
              : () async {
                  setState(() => _busy = true);
                  await widget.onEmailAuth(_emailCtrl.text.trim(), _passCtrl.text, _registerMode, _nameCtrl.text.trim());
                  if (mounted) setState(() => _busy = false);
                },
          child: Text(_registerMode ? 'Crear cuenta' : 'Ingresar'),
        ),
        TextButton(
          onPressed: () => setState(() => _registerMode = !_registerMode),
          child: Text(_registerMode ? 'Ya tengo cuenta · Ingresar' : '¿Nuevo en LOCALCHECK? Crear cuenta'),
        ),
      ],
    );
  }
}

class AdminOpsScreen extends StatefulWidget {
  final LocalCheckApi api;
  const AdminOpsScreen({super.key, required this.api});

  @override
  State<AdminOpsScreen> createState() => _AdminOpsScreenState();
}

class _AdminOpsScreenState extends State<AdminOpsScreen> {
  bool _loading = false;
  bool _sendingNotif = false;
  List<Map<String, dynamic>> _orders = [];
  List<Map<String, dynamic>> _templates = [];
  String _audience = 'all';
  String _actionSection = 'informes';
  bool _sendEmailCopy = false;
  final _targetEmailCtrl = TextEditingController();
  final _notifTitleCtrl = TextEditingController();
  final _notifMsgCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _targetEmailCtrl.dispose();
    _notifTitleCtrl.dispose();
    _notifMsgCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final out = await widget.api.fetchAdminOperations();
      if (out['ok'] == true && mounted) {
        setState(() => _orders = ((out['orders'] as List?) ?? []).cast<Map<String, dynamic>>());
      }
      final nt = await widget.api.fetchAdminNotifications();
      if (nt['ok'] == true && mounted) {
        setState(() => _templates = ((nt['templates'] as List?) ?? []).cast<Map<String, dynamic>>());
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _sendCustomNotification() async {
    if (_notifTitleCtrl.text.trim().isEmpty || _notifMsgCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Completa el título y mensaje de la notificación.')),
      );
      return;
    }
    if (_audience == 'user' && !_targetEmailCtrl.text.trim().contains('@')) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Ingresa el correo del cliente destinatario.')),
      );
      return;
    }
    setState(() => _sendingNotif = true);
    try {
      final out = await widget.api.sendAdminNotification({
        'audience': _audience,
        'targetEmail': _targetEmailCtrl.text.trim(),
        'title': _notifTitleCtrl.text.trim(),
        'message': _notifMsgCtrl.text.trim(),
        'actionSection': _actionSection,
        'sendEmailCopy': _sendEmailCopy,
      });
      if (out['ok'] == true && mounted) {
        _notifTitleCtrl.clear();
        _notifMsgCtrl.clear();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              _audience == 'all'
                  ? '✓ Notificación enviada a TODOS los clientes.'
                  : '✓ Notificación enviada a ${_targetEmailCtrl.text.trim()}.',
            ),
          ),
        );
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _sendingNotif = false);
    }
  }

  Future<void> _publishDialog(Map<String, dynamic> order) async {
    final verdictCtrl = TextEditingController(text: 'FAVORABLE');
    final summaryCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Publicar informe (${order['code']})'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: verdictCtrl, decoration: const InputDecoration(labelText: 'Veredicto (FAVORABLE / CONDICIONADO / INCOMPATIBLE)')),
            const SizedBox(height: 10),
            TextField(controller: summaryCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Resumen verificado para mostrar en la app')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancelar')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Publicar')),
        ],
      ),
    );
    if (ok == true && summaryCtrl.text.trim().isNotEmpty) {
      await widget.api.adminPublishReport(order['id'] as String, {
        'verdict': verdictCtrl.text.trim(),
        'summary': summaryCtrl.text.trim(),
      });
      await _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 36),
        children: [
          const StatusPill(label: 'PANEL ADMINISTRADOR · ACCESO ILIMITADO', tone: 'ok'),
          const SizedBox(height: 10),
          const Text('Enviar notificación a clientes', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),

          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: kCobaltSoft.withValues(alpha: 0.55),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: kCobaltBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (_templates.isNotEmpty) ...[
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: _templates.map((t) {
                      return ActionChip(
                        label: Text((t['label'] as String?) ?? '', style: const TextStyle(fontSize: 11.5)),
                        onPressed: () => setState(() {
                          _notifTitleCtrl.text = (t['title'] as String?) ?? '';
                          _notifMsgCtrl.text = (t['message'] as String?) ?? '';
                          _actionSection = (t['actionSection'] as String?) ?? 'informes';
                        }),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 10),
                ],
                DropdownButtonFormField<String>(
                  initialValue: _audience,
                  decoration: const InputDecoration(labelText: 'Destinatario'),
                  items: const [
                    DropdownMenuItem(value: 'all', child: Text('Todos los clientes (difusión general)')),
                    DropdownMenuItem(value: 'user', child: Text('Un cliente específico')),
                  ],
                  onChanged: (v) => setState(() => _audience = v ?? 'all'),
                ),
                if (_audience == 'user') ...[
                  const SizedBox(height: 10),
                  TextField(
                    controller: _targetEmailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(labelText: 'Correo del cliente *'),
                  ),
                ],
                const SizedBox(height: 10),
                TextField(
                  controller: _notifTitleCtrl,
                  decoration: const InputDecoration(labelText: 'Título de la notificación *'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _notifMsgCtrl,
                  maxLines: 3,
                  decoration: const InputDecoration(labelText: 'Mensaje para el cliente *'),
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('También enviar copia por correo', style: TextStyle(fontSize: 13)),
                  value: _sendEmailCopy,
                  onChanged: (v) => setState(() => _sendEmailCopy = v),
                ),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    onPressed: _sendingNotif ? null : _sendCustomNotification,
                    icon: const Icon(Icons.notifications_active_rounded, size: 18),
                    label: Text(_sendingNotif ? 'Enviando…' : 'Enviar notificación ahora'),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 22),

          const Text('Órdenes y publicación de informes', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
          const SizedBox(height: 12),
          if (_loading)
            const Center(child: CircularProgressIndicator())
          else if (_orders.isEmpty)
            const Text('No hay órdenes registradas todavía.', style: TextStyle(color: kGraphite500))
          else
            ..._orders.map((o) {
              final isPending = o['paymentStatus'] == 'PENDING_PAYMENT';
              return Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: kWhite,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: kBorder),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('${o['code']} · ${o['applicantName'] ?? ''} (${o['applicantEmail'] ?? ''})',
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                    Text('${o['serviceName']} · ${o['communeName'] ?? ''}', style: const TextStyle(fontSize: 12.5, color: kGraphite500)),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        if (isPending)
                          ElevatedButton(
                            onPressed: () async {
                              await widget.api.adminConfirmPayment(o['id'] as String);
                              await _load();
                            },
                            child: const Text('Aprobar pago'),
                          )
                        else
                          OutlinedButton(
                            onPressed: () => _publishDialog(o),
                            child: const Text('Publicar informe en app'),
                          ),
                      ],
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}
