import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../theme/localcheck_theme.dart';

class HomePortalScreen extends StatelessWidget {
  final Map<String, dynamic>? user;
  final int readyReportsCount;
  final VoidCallback onChooseAddress;
  final VoidCallback onChoosePatent;
  final VoidCallback onOpenReports;
  final VoidCallback onOpenPlans;

  const HomePortalScreen({
    super.key,
    required this.user,
    required this.readyReportsCount,
    required this.onChooseAddress,
    required this.onChoosePatent,
    required this.onOpenReports,
    required this.onOpenPlans,
  });

  @override
  Widget build(BuildContext context) {
    final firstName = (user?['name'] as String?)?.split(' ').first ?? 'Emprendedor';

    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 12, 18, 32),
      children: [
        const Soft3DIsoBanner(),
        const SizedBox(height: 18),
        Text(
          'Hola, $firstName.\n¿Qué necesitas hacer hoy?',
          style: const TextStyle(
            fontSize: 25,
            fontWeight: FontWeight.w700,
            color: kGraphite900,
            height: 1.15,
            letterSpacing: -0.5,
          ),
        ),
        const SizedBox(height: 6),
        const Text(
          'Elige directamente tu camino y te llevamos paso a paso en lenguaje sencillo.',
          style: TextStyle(fontSize: 14, color: kGraphite500, height: 1.45),
        ),
        const SizedBox(height: 18),

        // OPCIÓN 1: REVISAR UNA DIRECCIÓN
        Soft3DPortalCard(
          eyebrow: 'OPCIÓN 1 · FACTIBILIDAD',
          title: 'Revisar una dirección',
          description:
              'Ingresa tu dirección y rubro de inmediato. Te mostramos el plazo estimado, gestionamos los antecedentes oficiales y verás el informe final aquí en la app.',
          ctaLabel: 'Ingresar dirección →',
          footerHint: '346 comunas · \$50.000',
          icon: Icons.location_on_rounded,
          accentColor: kCobalt,
          softBg: kCobaltSoft,
          borderColor: kCobaltBorder,
          onTap: onChooseAddress,
        ),
        const SizedBox(height: 14),

        // OPCIÓN 2: ASESORÍA PARA UNA PATENTE
        Soft3DPortalCard(
          eyebrow: 'OPCIÓN 2 · PATENTES + IA',
          title: 'Asesoría para una patente',
          description:
              'Elige la patente y comuna, responde un cuestionario simple para saber si es factible y activa el checklist IA que revisa tus PDFs y fotos en vivo.',
          ctaLabel: 'Elegir patente →',
          footerHint: 'Checklist IA · \$50.000',
          icon: Icons.fact_check_rounded,
          accentColor: kEmerald,
          softBg: kEmeraldSoft,
          borderColor: kEmeraldBorder,
          onTap: onChoosePatent,
        ),
        const SizedBox(height: 22),

        const Divider(),
        const SizedBox(height: 14),

        // ACCESO RÁPIDO A MIS INFORMES Y PLANES
        Row(
          children: [
            Expanded(
              child: InkWell(
                onTap: onOpenReports,
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: kSurfaceSoft,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: kBorder),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Icon(Icons.description_rounded, color: kCobalt, size: 22),
                      const SizedBox(height: 8),
                      const Text(
                        'Mis Informes',
                        style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        readyReportsCount > 0
                            ? '$readyReportsCount listo(s) en la app'
                            : 'Ver estado de solicitudes',
                        style: const TextStyle(fontSize: 12, color: kGraphite500),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: InkWell(
                onTap: onOpenPlans,
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: kSurfaceSoft,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: kBorder),
                  ),
                  child: const Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(Icons.workspace_premium_rounded, color: kIndigo, size: 22),
                      SizedBox(height: 8),
                      Text(
                        'Planes y Packs',
                        style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                      ),
                      SizedBox(height: 2),
                      Text(
                        'Pack Apertura y más',
                        style: TextStyle(fontSize: 12, color: kGraphite500),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 18),

        // CONTACTO DIRECTO WHATSAPP + FALLBACK CORREO
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: kEmeraldSoft.withValues(alpha: 0.65),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: kEmeraldBorder),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                '¿Necesitas hablar directo con un asesor?',
                style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600, color: kGraphite900),
              ),
              const SizedBox(height: 4),
              const Text(
                'Escríbenos por WhatsApp o al correo oficial del administrador.',
                style: TextStyle(fontSize: 12.5, color: kGraphite700),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(backgroundColor: kEmerald),
                      onPressed: () => launchUrl(Uri.parse(kWhatsappUrl), mode: LaunchMode.externalApplication),
                      icon: const Icon(Icons.chat_rounded, size: 18),
                      label: const Text('WhatsApp'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => launchUrl(
                        Uri.parse('mailto:$kAdminEmail?subject=Consulta%20LOCALCHECK'),
                        mode: LaunchMode.externalApplication,
                      ),
                      icon: const Icon(Icons.mail_outline_rounded, size: 18),
                      label: const Text('Correo'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}
