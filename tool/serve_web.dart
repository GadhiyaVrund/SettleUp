import 'dart:io';

Future<void> main([List<String> args = const []]) async {
  final root = Directory(args.isEmpty ? 'build/web' : args.first);
  final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 4173);
  stdout.writeln('Serving ${root.path} at http://127.0.0.1:4173');
  await for (final request in server) {
    var path = request.uri.path == '/' ? '/index.html' : request.uri.path;
    final file = File('${root.path}${path.replaceAll('/', Platform.pathSeparator)}');
    final target = await file.exists() ? file : File('${root.path}${Platform.pathSeparator}index.html');
    final extension = target.path.split('.').last;
    request.response.headers.contentType = switch (extension) {
      'html' => ContentType.html,
      'js' => ContentType('application', 'javascript', charset: 'utf-8'),
      'css' => ContentType('text', 'css', charset: 'utf-8'),
      'json' => ContentType.json,
      'png' => ContentType('image', 'png'),
      'svg' => ContentType('image', 'svg+xml'),
      'wasm' => ContentType('application', 'wasm'),
      _ => ContentType.binary,
    };
    await target.openRead().pipe(request.response);
  }
}
