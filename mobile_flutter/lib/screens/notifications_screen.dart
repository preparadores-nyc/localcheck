import 'package:flutter/material.dart';
import '../services/localcheck_api.dart';
import '../theme/localcheck_theme.dart';

class NotificationsScreen extends StatefulWidget {
  final LocalCheckApi api;
  final Map<String, dynamic>? user;
  final VoidCallback onCountChanged;
  final ValueChanged<String> onNavigateSection;

  const NotificationsScreen({
    super.key,
    required this.api,
    required this.user,
    required this.onCountChanged,
    required this.onNavigateSection,
  });

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  final _emailCtrl = TextEditingController();
  bool _loading = false;
  List<Map<String, dynamic>> _items = [];

  @override
  void initState() {
    super.initState();
    _emailCtrl.text = (widget.user?['email'] as String?) ?? '';
    _load();
  }

  @override
  void dispose() {
    _emailCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final out = await widget.api.fetchNotifications(
        email: widget.user == null ? _emailCtrl.text.trim() : null,
      );
      if (out['ok'] == true && mounted) {
        setState(() {
          _items = ((out['notifications'] as List?) ?? []).cast<Map<String, dynamic>>();
        });
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
      widget.onCountChanged();
    }
  }

  Future<void> _markAll() async {
    await widget.api.markAllNotificationsRead(email: _emailCtrl.text.trim());
    await _load();
  }

  Future<void> _openItem(Map<String, dynamic> n) async {
    final id = n['id'] as String?;
    if (id != null) {
      await widget.api.markNotificationRead(id, email: _emailCtrl.text.trim());
      widget.onCountChanged();
    }
    final section = (n['actionSection'] as String?) ?? 'informes';
    widget.onNavigateSection(section);
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 36),
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const StatusPill(label: 'NOTIFICACIONES', tone: 'info'),
              if (_items.any((e) => e['isRead'] != true))
                TextButton(
                  onPressed: _markAll,
                  child: const Text('Marcar todas leídas'),
                ),
            ],
          ),
          const SizedBox(height: 8),
          const Text(
            'Avisos y novedades',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: kGraphite900),
          ),
          const SizedBox(height: 4),
          const Text(
            'Te avisamos apenas se confirme tu pago, cuando tu informe verificado esté listo en la app o cuando haya novedades de tu patente.',
            style: TextStyle(fontSize: 13.5, color: kGraphite500, height: 1.45),
          ),
          const SizedBox(height: 14),

          if (widget.user == null) ...[
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: kSurfaceSoft,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: kBorder),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  TextField(
                    controller: _emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(labelText: 'Tu correo de contacto (para ver tus avisos)'),
                  ),
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: _loading ? null : _load,
                      child: const Text('Consultar mis notificaciones'),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
          ],

          if (_loading)
            const Padding(
              padding: EdgeInsets.all(28),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_items.isEmpty)
            Container(
              padding: const EdgeInsets.all(26),
              decoration: BoxDecoration(
                color: kSurfaceSoft,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: kBorder),
              ),
              child: const Column(
                children: [
                  Icon(Icons.notifications_none_rounded, size: 38, color: kGraphite500),
                  SizedBox(height: 8),
                  Text('No tienes notificaciones pendientes', style: TextStyle(fontWeight: FontWeight.w600)),
                  SizedBox(height: 4),
                  Text(
                    'Apenas recibamos novedades sobre tus trámites o avisos del equipo aparecerán aquí.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 12.5, color: kGraphite500),
                  ),
                ],
              ),
            )
          else
            ..._items.map((n) {
              final unread = n['isRead'] != true;
              final cat = (n['category'] as String?) ?? 'aviso_admin';
              final tone = (cat == 'informe_listo' || cat == 'pago_confirmado')
                  ? 'ok'
                  : cat == 'documento_ia'
                      ? 'warn'
                      : 'info';
              return Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(15),
                decoration: BoxDecoration(
                  color: unread ? kCobaltSoft.withValues(alpha: 0.5) : kWhite,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: unread ? kCobaltBorder : kBorder),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        StatusPill(label: cat.replaceAll('_', ' ').toUpperCase(), tone: tone),
                        if (unread)
                          const Text('• NUEVA', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: kCobalt)),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      (n['title'] as String?) ?? '',
                      style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: kGraphite900),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      (n['message'] as String?) ?? '',
                      style: const TextStyle(fontSize: 13.5, color: kGraphite700, height: 1.45),
                    ),
                    const SizedBox(height: 10),
                    Align(
                      alignment: Alignment.centerRight,
                      child: OutlinedButton(
                        onPressed: () => _openItem(n),
                        child: Text((n['actionLabel'] as String?) ?? 'Abrir →'),
                      ),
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
