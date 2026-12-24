import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:url_launcher/url_launcher.dart';
import 'dart:math';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

typedef Data = Map<String, dynamic>;
List<Data> rows(dynamic value) => (value as List).cast<Data>();

String bookingKey() {
  final random = Random.secure();
  return base64Url.encode(List.generate(24, (_) => random.nextInt(256)));
}

class Failure implements Exception {
  final String message;
  final int status;
  const Failure(this.message, [this.status = 0]);
  @override
  String toString() => message;
}

class CustomerApi {
  static const _store = FlutterSecureStorage();
  static const _cookie = 'qetaro_session';
  final origin = Uri.parse(
    const String.fromEnvironment(
      'QETARO_API_URL',
      defaultValue: 'https://qetaro-api-1y6o.onrender.com',
    ),
  );
  late final _key = 'qetaro.${origin.origin}';
  final _http = HttpClient()..connectionTimeout = const Duration(seconds: 8);
  final user = ValueNotifier<Data?>(null);
  String? _token;
  final saved = ValueNotifier<List<Data>>([]);
  String? savedError;
  int _revision = 0;
  bool isSaved(String kind, String id) =>
      saved.value.any((item) => item['kind'] == kind && item['id'] == id);
  Future<void> refreshFavorites() async {
    final revision = ++_revision;
    savedError = null;
    if (user.value == null) {
      saved.value = [];
      return;
    }
    try {
      final data = await call('customer/favorites');
      if (revision == _revision) saved.value = rows(data['favorites']);
    } on Failure catch (error) {
      if (revision == _revision) {
        savedError = error.message;
        saved.value = [...saved.value];
      }
    }
  }

  Future<void> toggleFavorite(String kind, String id) async {
    final account = user.value;
    if (savedError != null) await refreshFavorites();
    if (user.value != account || account == null) return;
    if (savedError != null) throw Failure(savedError!);
    final revision = ++_revision;
    final result = await call(
      'customer/favorites',
      body: {'kind': kind, 'id': id, 'saved': !isSaved(kind, id)},
    );
    if (account == user.value && revision == _revision) {
      saved.value = rows(result['favorites']);
    }
  }

  Future<bool> openCheckout(String url) async {
    final uri = Uri.parse(url);
    if (uri.scheme != 'https' ||
        !(uri.host == 'chapa.co' || uri.host.endsWith('.chapa.co'))) {
      return false;
    }
    return launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  bool get visits => user.value?['home'] == '/visits';
  Future<void> restore() async {
    try {
      _token = await _store.read(key: _key);
      if (_token != null) {
        final provider = await _store.read(key: '$_key.visits') == 'yes';
        user.value = (await call(
          provider ? 'visits' : 'customer/session',
          query: provider ? {'session': '1'} : null,
        ))['user'];
      }
    } on Failure {
      // Browsing remains available when a session cannot be restored.
    } on Exception {
      _token = null;
    }
  }

  Future<void> _clear() async {
    _token = null;
    user.value = null;
    await _store.delete(key: _key);
    await _store.delete(key: '$_key.visits');
  }

  Future<void> logout() async {
    try {
      await call('auth/logout', body: {});
    } finally {
      await _clear();
    }
  }

  Future<Data> call(
    String path, {
    Data? body,
    Map<String, String>? query,
  }) async {
    if (!origin.isScheme('https') && !kDebugMode) {
      throw const Failure('This build needs an HTTPS server.');
    }
    final token = _token;
    try {
      final url = origin.replace(path: '/api/v1/$path', queryParameters: query);
      final request = await _http.openUrl(body == null ? 'GET' : 'POST', url);
      request.followRedirects = false;
      request.headers.set('x-qetaro-client', 'customer-app');
      if (token != null) request.cookies.add(Cookie(_cookie, token));
      if (body != null) {
        request.headers.contentType = ContentType.json;
        request.add(utf8.encode(jsonEncode(body)));
      }
      // The free Render instance can take a minute to wake up after inactivity.
      const wait = Duration(seconds: 15);
      final response = await request.close().timeout(
        origin.host.endsWith('.onrender.com')
            ? const Duration(seconds: 90)
            : wait,
      );
      final raw = await utf8.decoder.bind(response).join().timeout(wait);
      final status = response.statusCode;
      if ((status == 401 || status == 403) &&
          token != null &&
          token == _token) {
        await _clear();
      }
      final data = jsonDecode(raw);
      if (data is! Data) {
        throw const Failure('Unexpected server response. Please retry.');
      }
      if (status < 200 || status >= 300) {
        throw Failure(data['error']?['message'] ?? 'Please try again.', status);
      }
      if (path == 'customer/login' ||
          path == 'auth/register' ||
          path == 'visits/login') {
        final provider = path == 'visits/login';
        final session = response.cookies
            .where((c) => c.name == _cookie)
            .firstOrNull;
        if (session == null ||
            data['user']?['home'] != (provider ? '/visits' : '/appointments')) {
          throw const Failure('Please sign in with a customer account.');
        }
        await _store.write(key: '$_key.visits', value: provider ? 'yes' : 'no');
        await _store.write(key: _key, value: session.value);
        _token = session.value;
        user.value = data['user'];
      }
      return data;
    } on Failure {
      rethrow;
    } on FormatException {
      throw const Failure(
        'Check that the TeraHub server is running and up to date.',
      );
    } on IOException {
      throw const Failure(
        'Cannot reach TeraHub. Check your connection and try again.',
      );
    } on TimeoutException {
      throw const Failure(
        'The server took too long. Check your appointments before booking again.',
      );
    } on Exception {
      throw const Failure('Could not access secure storage on this device.');
    }
  }
}
