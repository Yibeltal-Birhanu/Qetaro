part of 'main.dart';

class WerefaLogo extends StatelessWidget {
  const WerefaLogo({super.key, this.width = 126});
  final double width;

  @override
  Widget build(BuildContext context) => Image.asset(
    'assets/werefa.png',
    width: width,
    height: width / 3,
    semanticLabel: 'Werefa · ወረፋ',
  );
}

class Splash extends StatelessWidget {
  final VoidCallback done;
  const Splash(this.done, {super.key});

  @override
  Widget build(BuildContext context) => Positioned.fill(
    child: BlockSemantics(
      child: Material(
        color: coral,
        child: TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: 2.2),
          duration: Duration(
            milliseconds: MediaQuery.disableAnimationsOf(context) ? 1 : 2200,
          ),
          onEnd: done,
          builder: (context, t, child) => FittedBox(
            child: SizedBox(
              width: 1080,
              height: 1920,
              child: Stack(
                children: [
                  Positioned.fill(child: CustomPaint(painter: _Clock(t))),
                  for (final (language, start) in const [
                    ('am', 1.03),
                    ('en', 1.16),
                  ])
                    _lettering(language, _ease(t, start, .42)),
                ],
              ),
            ),
          ),
        ),
      ),
    ),
  );

  // The two outlined wordmarks use the original composition's 1080px canvas.
  Widget _lettering(String language, double progress) => Positioned(
    top: 960 + 35 * (1 - progress),
    left: 0,
    child: Opacity(
      opacity: progress,
      child: Image.asset(
        'assets/splash-$language.png',
        width: 1080,
        height: 360,
        excludeFromSemantics: true,
      ),
    ),
  );
}

// Werefa Motion / Splash.html, with timings in seconds.
double _ease(double t, double start, double duration) =>
    .5 - .5 * math.cos(math.pi * ((t - start) / duration).clamp(0, 1));

class _Clock extends CustomPainter {
  final double t;
  const _Clock(this.t);

  double _pop(double start, double duration) {
    final x = ((t - start) / duration).clamp(0, 1) - 1;
    return 1 + 2.5 * x * x * x + 1.5 * x * x;
  }

  static final _wave =
      (Path()
            ..moveTo(27, 107)
            ..lineTo(49, 164)
            ..quadraticBezierTo(66, 200, 85, 162)
            ..lineTo(110, 96)
            ..lineTo(135, 162)
            ..quadraticBezierTo(154, 200, 171, 164)
            ..lineTo(193, 107))
          .computeMetrics()
          .first;

  @override
  void paint(Canvas canvas, Size size) {
    final rise = _ease(t, .23, .65);
    final turn = _ease(t, .09, 1.02);
    final gold = Paint()..color = const Color(0xffffe39b);
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..strokeWidth = 9
      ..color = ink.withValues(alpha: _ease(t, .08, .19));

    canvas.save();
    canvas.translate(size.width / 2, size.height / 2 - 355 * rise);
    canvas.save();
    canvas.scale(3.5 * (1 - rise) + 2.12 * rise);
    canvas.drawCircle(Offset.zero, 32 * (.22 + .78 * _pop(0, .32)), gold);
    void hand(double degrees, double length) {
      canvas.save();
      canvas.rotate(degrees * math.pi / 180);
      canvas.drawLine(Offset.zero, Offset(0, -length), stroke);
      canvas.restore();
    }

    hand(-180 + 360 * turn, 19);
    hand(45 + 30 * turn, 15);
    canvas.restore();

    canvas.scale(2.12);
    canvas.drawCircle(const Offset(-76, 21), 20 * _pop(.45, .34), gold);
    canvas.drawCircle(const Offset(76, 21), 20 * _pop(.91, .34), gold);
    canvas.translate(-110, -38);
    stroke
      ..strokeWidth = 35
      ..color = paper.withValues(alpha: _ease(t, .52, .09));
    canvas.drawPath(
      _wave.extractPath(0, _wave.length * _ease(t, .52, .62)),
      stroke,
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(_Clock oldDelegate) => t != oldDelegate.t;
}
