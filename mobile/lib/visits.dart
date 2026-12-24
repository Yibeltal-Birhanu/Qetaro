part of 'main.dart';

class VisitDesk extends StatefulWidget {
  final CustomerApi api;
  const VisitDesk(this.api, {super.key});
  @override
  State<VisitDesk> createState() => _VisitDeskState();
}

class _VisitDeskState extends State<VisitDesk> with WidgetsBindingObserver {
  int tab = 0;
  String? date, error;
  Data? data;
  bool busy = false;
  final travel = TextEditingController();
  bool accepting = true;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(load());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    travel.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && tab == 0 && !busy) {
      unawaited(load());
    }
  }

  Future<void> load({String? path, Data? body}) async {
    if (busy) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      if (path != null) await widget.api.call(path, body: body);
      if (!mounted) return;
      final result = await widget.api.call('visits', query: {'date': ?date});
      if (!mounted) return;
      data = result;
      final day = result['day'];
      if (day != null) {
        travel.text = day['buffer'].toString();
        accepting = !day['paused'];
      }
      if (path != null) notice(context, 'Changes saved');
    } on Failure catch (e) {
      data = null;
      error = e.message;
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> external(Uri uri) async {
    try {
      if (await launchUrl(uri, mode: LaunchMode.externalApplication)) return;
    } on Exception {
      /* Display a fallback when no handler is available. */
    }
    if (mounted) notice(context, 'Could not open this link on your device.');
  }

  void website(String path) => external(Uri.https('qetaro.vercel.app', path));
  Future<void> signOut() async {
    try {
      await widget.api.logout();
    } on Exception {
      if (mounted) notice(context, 'Signed out on this device.');
    }
  }

  Future<void> change(Data visit, String to, String label) async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('$label?'),
        content: Text(
          "${visit['name']} · ${visit['service']}\n${visitTime(visit['startsAt'])}",
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Go back'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Confirm'),
          ),
        ],
      ),
    );
    if (yes == true && mounted) {
      await load(
        path: "business/appointments/${visit['id']}/transition",
        body: {'to': to},
      );
    }
  }

  Widget card(Data v) {
    final actions = switch (v['status']) {
      'CONFIRMED' => {'ARRIVED': 'I’ve arrived', 'CANCELLED': 'Cancel visit'},
      'ARRIVED' => {'IN_SERVICE': 'Start service', 'NO_SHOW': 'No show'},
      'IN_SERVICE' => {'COMPLETED': 'Complete visit'},
      _ => <String, String>{},
    };
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: panel(
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              DateFormat('h:mm a').format(eat(DateTime.parse(v['startsAt']))),
              style: title.copyWith(color: accent),
            ),
            Text(v['name'], style: heading.copyWith(fontSize: 22)),
            Text("${v['service']} · ${v['reference']}", style: small),
            Text(v['status'].toString().replaceAll('_', ' '), style: small),
            if (v['address'] != null) ...[gap, SelectableText(v['address'])],
            Wrap(
              spacing: 8,
              children: [
                if (v['phone'] != null)
                  TextButton.icon(
                    onPressed: () =>
                        external(Uri(scheme: 'tel', path: v['phone'])),
                    icon: const Icon(Icons.call_outlined),
                    label: const Text('Call'),
                  ),
                if (v['address'] != null)
                  TextButton.icon(
                    onPressed: () => external(
                      Uri.https('www.google.com', '/maps/dir/', {
                        'api': '1',
                        'destination': v['address'],
                      }),
                    ),
                    icon: const Icon(Icons.near_me_outlined),
                    label: const Text('Directions'),
                  ),
              ],
            ),
            for (final a in actions.entries)
              if (a.key == 'CANCELLED' || a.key == 'NO_SHOW')
                TextButton(
                  onPressed: busy ? null : () => change(v, a.key, a.value),
                  child: Text(
                    a.value,
                    style: const TextStyle(color: Colors.red),
                  ),
                )
              else
                FilledButton(
                  onPressed: busy ? null : () => change(v, a.key, a.value),
                  child: Text(a.value),
                ),
          ],
        ),
      ),
    );
  }

  void go(String? target) {
    if (busy) return;
    date = target;
    unawaited(load());
  }

  List<Widget> schedule(Data day) {
    final current = DateTime.parse(day['date']);
    final visits = rows(day['visits']);
    String step(int n) =>
        DateFormat('yyyy-MM-dd').format(current.add(Duration(days: n)));
    return [
      panel(
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              data!['name'],
              style: title.copyWith(color: const Color(0xffa4ebd3)),
            ),
            gap,
            Text(
              "${visits.where((v) => v['phone'] != null).length} remaining",
              style: heading.copyWith(color: paper),
            ),
            Text(
              "${day['paused'] ? 'Bookings paused' : 'Accepting bookings'} · ${day['buffer']} min travel",
              style: small.copyWith(color: paper),
            ),
          ],
        ),
        color: ink,
      ),
      gap,
      Row(
        children: [
          IconButton(
            tooltip: 'Previous day',
            onPressed: () => go(step(-1)),
            icon: const Icon(Icons.chevron_left),
          ),
          Expanded(
            child: TextButton(
              onPressed: () => go(null),
              child: Text(
                DateFormat('EEE, d MMM').format(current),
                style: title,
              ),
            ),
          ),
          IconButton(
            tooltip: 'Next day',
            onPressed: () => go(step(1)),
            icon: const Icon(Icons.chevron_right),
          ),
        ],
      ),
      Center(
        child: Text(
          day['date'] == day['today']
              ? 'Today · East Africa Time'
              : 'Tap the date to return to today',
          style: small,
        ),
      ),
      gap,
      if (visits.isEmpty)
        panel(const Text('No visits scheduled for this day.')),
      ...visits.map(card),
      if (day['nextDate'] != null)
        TextButton(
          onPressed: () => go(day['nextDate']),
          child: Text("Next scheduled day · ${day['nextDate']}"),
        ),
    ];
  }

  List<Widget> settings(Data day) => [
    Text(data!['name'], style: heading),
    Text(widget.api.user.value!['phone'], style: small),
    gap,
    panel(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Accept new bookings'),
            value: accepting,
            onChanged: busy ? null : (v) => setState(() => accepting = v),
          ),
          gap,
          TextField(
            controller: travel,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(
              labelText: 'Travel time in minutes',
            ),
          ),
          gap,
          const Text('Existing visits stay on your calendar.', style: small),
          gap,
          FilledButton(
            onPressed: busy
                ? null
                : () {
                    final minutes = int.tryParse(travel.text);
                    if (minutes == null || minutes < 0 || minutes > 240) {
                      notice(context, 'Enter 0 to 240 minutes.');
                      return;
                    }
                    load(
                      path: 'visits',
                      body: {'buffer': minutes, 'paused': !accepting},
                    );
                  },
            child: const Text('Save availability'),
          ),
        ],
      ),
    ),
    gap,
    const Text('My services', style: title),
    for (final s in rows(day['services']))
      ListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(s['name']),
        subtitle: Text("${s['durationMinutes']} min"),
        trailing: Text(s['price'] == null ? 'On request' : "ETB ${s['price']}"),
      ),
    const Divider(),
    for (final item in const [
      ('services', 'Edit services'),
      ('gallery', 'Portfolio'),
      ('team', 'Weekly hours'),
      ('settings', 'Public profile'),
    ])
      ListTile(
        title: Text(item.$2),
        trailing: const Icon(Icons.open_in_new),
        onTap: () => website('/dashboard/${item.$1}'),
      ),
    const Text(
      'These links open the website. You may need to sign in again.',
      style: small,
    ),
  ];
  @override
  Widget build(BuildContext context) {
    final Data? day = data?['day'];
    return Scaffold(
      appBar: AppBar(
        title: Text(tab == 0 ? 'My visits' : 'My work'),
        actions: [
          IconButton(
            tooltip: 'Sign out',
            onPressed: busy ? null : signOut,
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: load,
          child: ListView(
            padding: gutter,
            physics: const AlwaysScrollableScrollPhysics(),
            children: [
              if (busy) const LinearProgressIndicator(),
              if (error != null) ...[
                Text(error!),
                TextButton(onPressed: load, child: const Text('Retry')),
              ] else if (day != null)
                ...(tab == 0 ? schedule(day) : settings(day))
              else if (data != null) ...[
                Text(data!['name'], style: heading),
                gap,
                Text(
                  "Account status · ${data!['status'].toString().replaceAll('_', ' ')}",
                ),
                gap,
                const Text(
                  'Check your verification and subscription before accepting visits.',
                ),
                gap,
                FilledButton(
                  onPressed: () => website('/business'),
                  child: const Text('View account details'),
                ),
              ],
            ],
          ),
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: (i) => setState(() => tab = i),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.route_outlined),
            label: 'Visits',
          ),
          NavigationDestination(icon: Icon(Icons.tune), label: 'My work'),
        ],
      ),
    );
  }
}
