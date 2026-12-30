import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../theme/localcheck_theme.dart';

/// Gráfica 3D animada de apertura al abrir la app (Android & iPhone).
class Splash3DOverlay extends StatefulWidget {
  final VoidCallback onFinished;

  const Splash3DOverlay({super.key, required this.onFinished});

  @override
  State<Splash3DOverlay> createState() => _Splash3DOverlayState();
}

class _Splash3DOverlayState extends State<Splash3DOverlay>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 1750))
      ..forward().whenComplete(() {
        if (mounted) widget.onFinished();
      });
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _ctrl,
      builder: (context, _) {
        final t = _ctrl.value;
        final fadeOut = t > 0.82 ? (1.0 - (t - 0.82) / 0.18).clamp(0.0, 1.0) : 1.0;
        final pop = Curves.easeOutBack.transform((t * 1.8).clamp(0.0, 1.0));
        final rotY = (1.0 - pop) * 0.65;

        return Opacity(
          opacity: fadeOut,
          child: Container(
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFFFFFFFF), Color(0xFFF8FAFC), Color(0xFFEFF6FF), Color(0xFFECFDF5)],
              ),
            ),
            child: Stack(
              alignment: Alignment.center,
              children: [
                CustomPaint(
                  size: MediaQuery.sizeOf(context),
                  painter: _Splash3DRingsPainter(t),
                ),
                Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Transform(
                      alignment: Alignment.center,
                      transform: Matrix4.identity()
                        ..setEntry(3, 2, 0.0018)
                        ..rotateY(rotY)
                        ..scaleByDouble(0.75 + 0.25 * pop, 0.75 + 0.25 * pop, 1.0, 1.0),
                      child: Container(
                        width: 108,
                        height: 108,
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: kWhite,
                          border: Border.all(color: kCobaltBorder, width: 2),
                          boxShadow: [
                            BoxShadow(
                              color: kCobalt.withValues(alpha: 0.22),
                              blurRadius: 34,
                              offset: const Offset(0, 16),
                            ),
                          ],
                        ),
                        child: ClipOval(
                          child: Image.asset(
                            'assets/localcheck_logo_round.png',
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => const Icon(Icons.verified_rounded, size: 54, color: kCobalt),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 22),
                    const Text(
                      'LOCALCHECK',
                      style: TextStyle(
                        fontSize: 28,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 5,
                        color: kGraphite900,
                      ),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'FACTIBILIDAD · SATÉLITE · 346 COMUNAS',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 2,
                        color: kGraphite500,
                      ),
                    ),
                    const SizedBox(height: 22),
                    SizedBox(
                      width: 170,
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(999),
                        child: LinearProgressIndicator(
                          value: (t / 0.85).clamp(0.0, 1.0),
                          minHeight: 4,
                          backgroundColor: kBorder,
                          color: kCobalt,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _Splash3DRingsPainter extends CustomPainter {
  final double t;
  _Splash3DRingsPainter(this.t);

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2 - 28);
    final p1 = Paint()
      ..color = kCobalt.withValues(alpha: 0.16)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.6;
    final p2 = Paint()
      ..color = kEmerald.withValues(alpha: 0.18)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;

    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(t * math.pi * 1.4);
    canvas.drawOval(Rect.fromCenter(center: Offset.zero, width: 230, height: 110), p1);
    canvas.rotate(-t * math.pi * 2.1);
    canvas.drawOval(Rect.fromCenter(center: Offset.zero, width: 270, height: 126), p2);
    canvas.restore();

    // Floating 3D pastel isometric cubes
    for (int i = 0; i < 4; i++) {
      final angle = t * math.pi * 2 + i * (math.pi / 2);
      final dx = c.dx + math.cos(angle) * 118;
      final dy = c.dy + math.sin(angle) * 58;
      final cubeColor = i.isEven ? kCobalt : kEmerald;
      final r = RRect.fromRectAndRadius(Rect.fromCenter(center: Offset(dx, dy), width: 14, height: 14), const Radius.circular(4));
      canvas.drawRRect(r, Paint()..color = cubeColor.withValues(alpha: 0.35));
    }
  }

  @override
  bool shouldRepaint(covariant _Splash3DRingsPainter oldDelegate) => oldDelegate.t != t;
}
