import 'package:flutter/material.dart';
import '../services/localcheck_api.dart';
import '../theme/localcheck_theme.dart';

class MyReportsScreen extends StatefulWidget {
  final LocalCheckApi api;
  final Map<String, dynamic>? user;

  const MyReportsScreen({super.key, required this.api, required this.user});

  @override
  State<MyReportsScreen> createState() => _MyReportsScreenState();
}

class _MyReportsScreenState extends State<MyReportsScreen> {
  final _emailCtrl = TextEditingController();
  final _codeCtrl = TextEditingController();
  bool _loading = false;
  List<Map<String, dynamic>> _reports = [];

  @override
  void initState() {
    super.initState();
    _emailCtrl.text = (widget.user?['email'] as String?) ?? '';
    _load();
  }

  @override
  void dispose() {
    _emailCtrl.dispose();
    _codeCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final out = await widget.api.fetchMyReports(
        email: _emailCtrl.text.trim(),
        code: _codeCtrl.text.trim(),
      );
      if (out['ok'] == true && mounted) {
        setState(() {
          _reports = ((out['reports'] as List?) ?? []).cast<Map<String, dynamic>>();
        });
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 36),
        children: [
          const StatusPill(label: 'MIS INFORMES EN LA APP', tone: 'info'),
          const SizedBox(height: 10),
          const Text(
            'Informes verificados y seguimiento',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: kGraphite900),
          ),
          const SizedBox(height: 4),
          const Text(
            'Cuando recibamos los antecedentes oficiales de tu dirección o trámite, tu informe final aparecerá aquí listo para revisar.',
            style: TextStyle(fontSize: 13.5, color: kGraphite500, height: 1.45),
          ),
          const SizedBox(height: 14),

          Container(
            decoration: BoxDecoration(
              color: kSurfaceSoft,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: kBorder),
            ),
            child: ExpansionTile(
              initiallyExpanded: widget.user == null,
              shape: const Border(),
              title: const Text(
                'Buscar por correo o código de orden',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
              ),
              childrenPadding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
              children: [
                TextField(
                  controller: _emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Correo usado en la solicitud'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _codeCtrl,
                  decoration: const InputDecoration(labelText: 'Código (opcional)', hintText: 'LC-SRV-1234'),
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: _loading ? null : _load,
                    child: Text(_loading ? 'Consultando…' : 'Buscar mi informe'),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          if (_loading)
            const Padding(
              padding: EdgeInsets.all(28),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_reports.isEmpty)
            Container(
              padding: const EdgeInsets.all(26),
              decoration: BoxDecoration(
                color: kSurfaceSoft,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: kBorder),
              ),
              child: const Column(
                children: [
                  Icon(Icons.folder_open_rounded, size: 36, color: kGraphite500),
                  SizedBox(height: 8),
                  Text('Aún no hay informes asociados', style: TextStyle(fontWeight: FontWeight.w600)),
                  SizedBox(height: 4),
                  Text(
                    'Solicita una evaluación de dirección o asesoría de patente y verás su avance aquí.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 12.5, color: kGraphite500),
                  ),
                ],
              ),
            )
          else
            ..._reports.map((r) {
              final fr = r['finalReport'] as Map<String, dynamic>?;
              final isReady = fr?['status'] == 'LISTO';
              final isPaid = r['paymentStatus'] == 'PAID' || r['paymentStatus'] == 'ADMIN_FREE_UNLOCKED';
              final tl = r['timeline'] as Map<String, dynamic>?;

              return Container(
                margin: const EdgeInsets.only(bottom: 14),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: kWhite,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: isReady ? kEmeraldBorder : kBorder),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          '${r['code'] ?? ''} · ${r['communeName'] ?? ''}',
                          style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: kCobalt),
                        ),
                        StatusPill(
                          label: isReady
                              ? 'Informe listo'
                              : isPaid
                                  ? 'En gestión'
                                  : 'Pendiente pago',
                          tone: isReady ? 'ok' : isPaid ? 'warn' : 'neutral',
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      (r['serviceName'] as String?) ?? '',
                      style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700),
                    ),
                    if ((r['address'] as String?)?.isNotEmpty == true) ...[
                      const SizedBox(height: 3),
                      Text('Dirección: ${r['address']}', style: const TextStyle(fontSize: 13, color: kGraphite700)),
                    ],
                    if (isReady && fr != null) ...[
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
                              'Veredicto: ${fr['verdict'] ?? 'FAVORABLE'}',
                              style: const TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF065F46)),
                            ),
                            if ((fr['summary'] as String?)?.isNotEmpty == true) ...[
                              const SizedBox(height: 4),
                              Text(fr['summary'] as String, style: const TextStyle(fontSize: 13, color: Color(0xFF064E3B))),
                            ],
                            ...((fr['findings'] as List?) ?? []).map(
                              (f) => Padding(
                                padding: const EdgeInsets.only(top: 4),
                                child: Text('• $f', style: const TextStyle(fontSize: 12.5, color: Color(0xFF064E3B))),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ] else if (tl != null) ...[
                      const SizedBox(height: 8),
                      Text(
                        '⏱ Entrega estimada: ${tl['daysLabel'] ?? ''} (${tl['estimatedDateFrom'] ?? ''} - ${tl['estimatedDateTo'] ?? ''})',
                        style: const TextStyle(fontSize: 12.5, color: kGraphite500),
                      ),
                    ],
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}
