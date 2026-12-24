part of 'main.dart';

class SignIn extends StatefulWidget {
  final CustomerApi api;
  final bool provider;
  const SignIn(this.api, {super.key, this.provider = false});
  @override
  State<SignIn> createState() => _SignInState();
}

class _SignInState extends State<SignIn> {
  final name = TextEditingController(),
      phone = TextEditingController(),
      email = TextEditingController(),
      password = TextEditingController();
  bool register = false, busy = false, hide = true;
  String? error;
  @override
  void dispose() {
    name.dispose();
    phone.dispose();
    email.dispose();
    password.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    if (busy) return;
    if ((register && name.text.trim().length < 2) ||
        phone.text.trim().isEmpty ||
        password.text.isEmpty) {
      setState(() => error = 'Complete the required fields with your details.');
      return;
    }
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await widget.api.call(
        widget.provider
            ? 'visits/login'
            : register
            ? 'auth/register'
            : 'customer/login',
        body: {
          if (register) 'fullName': name.text.trim(),
          if (register && email.text.trim().isNotEmpty)
            'email': email.text.trim(),
          if (!register && phone.text.contains('@'))
            'email': phone.text.trim()
          else
            'phone': phone.text.trim(),
          'password': password.text,
        },
      );
      if (mounted) Navigator.pop(context, true);
    } on Failure catch (e) {
      if (mounted) {
        setState(() {
          busy = false;
          error = e.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !busy,
    child: Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: ListView(
          padding: gutter,
          children: [
            const Center(child: TeraHubLogo(width: 174)),
            gap,
            Text(
              widget.provider
                  ? 'Home visits'
                  : register
                  ? 'Create your account'
                  : 'Welcome back',
              textAlign: TextAlign.center,
              style: heading.copyWith(fontSize: 29),
            ),
            Text(
              widget.provider
                  ? 'Sign in with the owner account you used to register your home visit profile.'
                  : 'Book and manage your appointments with TeraHub.',
              textAlign: TextAlign.center,
              style: small,
            ),
            gap,
            if (register) ...[
              TextField(
                controller: name,
                textCapitalization: TextCapitalization.words,
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(
                  labelText: 'Full name',
                  prefixIcon: Icon(Icons.person_outline),
                ),
              ),
              gap,
            ],
            TextField(
              controller: phone,
              keyboardType: register
                  ? TextInputType.phone
                  : TextInputType.emailAddress,
              autocorrect: false,
              textInputAction: TextInputAction.next,
              decoration: InputDecoration(
                labelText: register ? 'Phone number' : 'Phone number or email',
                hintText: register ? '0912 345 678' : null,
                prefixIcon: Icon(
                  register ? Icons.phone_outlined : Icons.person_outline,
                ),
              ),
            ),
            if (register) ...[
              gap,
              TextField(
                controller: email,
                keyboardType: TextInputType.emailAddress,
                autocorrect: false,
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(
                  labelText: 'Email (optional)',
                  prefixIcon: Icon(Icons.email_outlined),
                ),
              ),
            ],
            gap,
            TextField(
              controller: password,
              obscureText: hide,
              onSubmitted: (_) => submit(),
              decoration: InputDecoration(
                labelText: 'Password',
                helperText: register
                    ? '8+ characters, including a letter and a number'
                    : null,
                helperMaxLines: 2,
                prefixIcon: const Icon(Icons.lock_outline),
                suffixIcon: IconButton(
                  tooltip: hide ? 'Show password' : 'Hide password',
                  onPressed: () => setState(() => hide = !hide),
                  icon: Icon(
                    hide
                        ? Icons.visibility_outlined
                        : Icons.visibility_off_outlined,
                  ),
                ),
              ),
            ),
            if (error != null)
              Padding(
                padding: const EdgeInsets.only(top: 16),
                child: Text(
                  error!,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              ),
            gap,
            FilledButton(
              onPressed: busy ? null : submit,
              child: Text(
                busy
                    ? 'Please wait…'
                    : register
                    ? 'Create account'
                    : 'Sign in',
              ),
            ),
            if (!widget.provider)
              TextButton(
                onPressed: busy
                    ? null
                    : () => setState(() {
                        register = !register;
                        error = null;
                      }),
                child: Text(
                  register
                      ? 'Already registered? Sign in'
                      : 'New to TeraHub? Create account',
                ),
              ),
          ],
        ),
      ),
    ),
  );
}

class Personal extends StatefulWidget {
  final CustomerApi api;
  final bool appointments;
  final Future<void> restore;
  final VoidCallback switchTab;
  const Personal(
    this.api,
    this.appointments,
    this.restore,
    this.switchTab, {
    super.key,
  });
  @override
  State<Personal> createState() => _PersonalState();
}

class _PersonalState extends State<Personal> {
  bool past = false, busy = false;
  Future<Data>? visits;
  Future<void> refresh() async {
    if (!mounted) return;
    setState(() {
      visits = widget.api.call('customer/appointments');
    });
    try {
      await visits;
    } on Failure {
      /* rendered inline */
    }
  }

  Future<void> cancel(Data a) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Cancel appointment?'),
        content: Text(
          "${a['service']['name']}\n${visitTime(a['startsAt'])} EAT\n\n${a['cancellationPolicyText'] ?? 'This will release your time slot.'}${a['deposit'] == null ? '' : '\nThe deposit will be reviewed for a refund.'}",
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Keep booking'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Yes, cancel'),
          ),
        ],
      ),
    );
    if (!mounted || ok != true) return;
    setState(() => busy = true);
    try {
      await widget.api.call("appointments/${a['id']}/cancel", body: {});
      if (mounted) notice(context, 'Appointment cancelled.');
    } on Failure catch (e) {
      if (mounted) notice(context, e);
    } finally {
      if (mounted) setState(() => busy = false);
    }
    if (widget.api.user.value != null) await refresh();
  }

  Widget visit(Data a) => Padding(
    padding: const EdgeInsets.only(bottom: 14),
    child: panel(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            "${a['status'].toString().replaceAll('_', ' ')}   ·   ${a['reference']}",
            style: small.copyWith(
              color: accent,
              fontWeight: FontWeight.bold,
              fontSize: 12,
            ),
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              Container(
                decoration: BoxDecoration(
                  color: ink,
                  borderRadius: BorderRadius.circular(14),
                ),
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 9,
                ),
                child: Column(
                  children: [
                    Text(
                      DateFormat(
                        'dd',
                      ).format(eat(DateTime.parse(a['startsAt']))),
                      style: heading.copyWith(color: paper),
                    ),
                    Text(
                      DateFormat('MMM')
                          .format(eat(DateTime.parse(a['startsAt'])))
                          .toUpperCase(),
                      style: small.copyWith(color: paper, fontSize: 11),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(a['service']['name'], style: heading),
                    Text(
                      '${DateFormat('EEEE · h:mm a').format(eat(DateTime.parse(a['startsAt'])))} EAT',
                      style: small,
                    ),
                  ],
                ),
              ),
            ],
          ),
          const Divider(height: 28),
          Text(
            "${a['business']['name']} · ${a['branch']['name']}",
            style: small,
          ),
          Text(a['branch']['address'], style: small),
          const SizedBox(height: 6),
          Text(
            "${a['provider']['displayName']} · ${a['service']['durationMinutes']} min · ${cost(a['service'])}",
            style: small,
          ),
          if (a['deposit'] != null)
            Text(
              a['deposit']['review']
                  ? 'Deposit under refund review'
                  : "Paid ETB ${a['deposit']['paid']}  /  Balance ETB ${a['deposit']['balance']}",
              style: small.copyWith(color: accent),
            ),
          if (!past && a['cancellationPolicyText'] != null)
            Text(a['cancellationPolicyText'], style: small),
          Wrap(
            spacing: 8,
            children: [
              if (a['canReschedule'])
                TextButton(
                  onPressed: busy
                      ? null
                      : () async {
                          final ok = await open<bool>(
                            context,
                            Booking(
                              widget.api,
                              a['business'],
                              a['branch'],
                              a['service'],
                              [a['provider']],
                              original: a['id'],
                            ),
                          );
                          if (ok == true) await refresh();
                        },
                  child: const Text('Reschedule'),
                ),
              if (a['canCancel'])
                TextButton(
                  onPressed: busy ? null : () => cancel(a),
                  child: const Text(
                    'Cancel',
                    style: TextStyle(color: Color(0xffad362b)),
                  ),
                ),
            ],
          ),
        ],
      ),
    ),
  );
  @override
  Widget build(BuildContext context) => FutureBuilder<void>(
    future: widget.restore,
    builder: (context, s) {
      if (s.connectionState != ConnectionState.done) return loading();
      return ValueListenableBuilder<Data?>(
        valueListenable: widget.api.user,
        builder: (context, user, _) {
          if (user == null) visits = null;
          return RefreshIndicator(
            onRefresh: () => user != null && widget.appointments
                ? refresh()
                : Future.value(),
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: gutter,
              children: [
                Text(
                  widget.appointments ? 'Appointments' : 'Account',
                  textAlign: TextAlign.center,
                  style: heading,
                ),
                gap,
                if (user == null) ...[
                  const SizedBox(height: 42),
                  Center(
                    child: CircleAvatar(
                      backgroundColor: blush,
                      radius: 44,
                      child: Icon(
                        widget.appointments
                            ? Icons.calendar_month_outlined
                            : Icons.person_outline_rounded,
                        color: accent,
                        size: 44,
                      ),
                    ),
                  ),
                  gap,
                  Text(
                    widget.appointments
                        ? 'Your visits in one place'
                        : 'Welcome to TeraHub',
                    textAlign: TextAlign.center,
                    style: heading,
                  ),
                  gap,
                  const Text(
                    'Sign in to book a visit, change a time or view previous appointments.',
                    style: small,
                    textAlign: TextAlign.center,
                  ),
                  gap,
                  FilledButton(
                    onPressed: () => open<bool>(context, SignIn(widget.api)),
                    child: const Text('Sign in or register'),
                  ),
                  if (!widget.appointments) ...[
                    gap,
                    OutlinedButton.icon(
                      icon: const Icon(Icons.home_work_outlined),
                      label: const Text('Home visit provider sign in'),
                      onPressed: () => open<bool>(
                        context,
                        SignIn(widget.api, provider: true),
                      ),
                    ),
                    TextButton(
                      onPressed: () => launchUrl(
                        Uri.parse('https://qetaro.vercel.app/business'),
                        mode: LaunchMode.externalApplication,
                      ),
                      child: const Text('Offer services at home'),
                    ),
                  ],
                ] else if (!widget.appointments) ...[
                  panel(
                    Row(
                      children: [
                        avatar(user['fullName'], radius: 31),
                        const SizedBox(width: 16),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(user['fullName'], style: title),
                              Text(user['phone'], style: small),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  gap,
                  ListTile(
                    onTap: widget.switchTab,
                    leading: const Icon(Icons.calendar_today_outlined),
                    title: const Text('My appointments'),
                    trailing: const Icon(Icons.chevron_right),
                  ),
                  const Divider(),
                  ListTile(
                    leading: const Icon(Icons.help_outline_rounded),
                    title: const Text('Booking help'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => showModalBottomSheet<void>(
                      context: context,
                      showDragHandle: true,
                      builder: (_) => const SafeArea(
                        child: SingleChildScrollView(
                          padding: gutter,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text('Booking help', style: heading),
                              gap,
                              Text('How do I book?', style: title),
                              Text(
                                'Choose a business in Explore, select a service, then pick your provider, date and time. All times are in East Africa Time.',
                                style: small,
                              ),
                              gap,
                              Text('Can I change my visit?', style: title),
                              Text(
                                'Open Upcoming in Appointments. Choose Reschedule or Cancel when available. If changes are closed, contact the branch.',
                                style: small,
                              ),
                              gap,
                              Text('Was I charged?', style: title),
                              Text(
                                'Test payments reserve your time without a charge. For paid appointments, a deposit moves with a rescheduled visit. Cancellations go to refund review.',
                                style: small,
                              ),
                              gap,
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                  const Divider(),
                  ListTile(
                    enabled: !busy,
                    onTap: () async {
                      setState(() => busy = true);
                      try {
                        await widget.api.logout();
                      } on Exception {
                        if (context.mounted) {
                          notice(
                            context,
                            'Signed out locally. Could not confirm server logout.',
                          );
                        }
                      } finally {
                        if (mounted) setState(() => busy = false);
                      }
                    },
                    leading: const Icon(Icons.logout),
                    title: const Text('Sign out'),
                  ),
                ] else ...[
                  SegmentedButton<bool>(
                    showSelectedIcon: false,
                    style: SegmentedButton.styleFrom(
                      backgroundColor: fog,
                      foregroundColor: muted,
                      selectedBackgroundColor: ink,
                      selectedForegroundColor: paper,
                      side: BorderSide.none,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    segments: const [
                      ButtonSegment(value: false, label: Text('Upcoming')),
                      ButtonSegment(value: true, label: Text('History')),
                    ],
                    selected: {past},
                    onSelectionChanged: (v) => setState(() => past = v.first),
                  ),
                  gap,
                  result(
                    visits ??= widget.api.call('customer/appointments'),
                    refresh,
                    (data) {
                      final deposits = past
                          ? <Data>[]
                          : rows(data['deposits'] ?? []);
                      final list = rows(data[past ? 'past' : 'upcoming']);
                      return Column(
                        children: [
                          for (final deposit in deposits)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 14),
                              child: panel(
                                ListTile(
                                  contentPadding: EdgeInsets.zero,
                                  title: Text(
                                    deposit['status'] == 'REVIEW'
                                        ? 'Refund review'
                                        : deposit['status'] == 'EXPIRED'
                                        ? 'Hold ended'
                                        : 'Finish payment',
                                    style: title,
                                  ),
                                  subtitle: Text(
                                    "${visitTime(deposit['startsAt'])}\nETB ${deposit['amount']} deposit",
                                  ),
                                  trailing: const Icon(Icons.chevron_right),
                                ),
                                color: blush,
                                tap: () async {
                                  await open<bool>(
                                    context,
                                    Checkout(widget.api, deposit),
                                  );
                                  await refresh();
                                },
                              ),
                            ),
                          if (list.isEmpty && deposits.isEmpty) ...[
                            feedbackBox(
                              past
                                  ? 'No past appointments.'
                                  : 'No upcoming appointments.',
                              icon: Icons.event_available_outlined,
                            ),
                            FilledButton(
                              onPressed: widget.switchTab,
                              child: const Text('Explore businesses'),
                            ),
                          ],
                          for (final a in list) visit(a),
                        ],
                      );
                    },
                  ),
                ],
              ],
            ),
          );
        },
      );
    },
  );
}
