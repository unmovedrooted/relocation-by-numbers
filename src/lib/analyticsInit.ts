/**
 * The Google Analytics start-up script. Calculators keep what a visitor types (salary, home price, city) in the page address so a
 * scenario can be shared, and Analytics reads that address on its own each time it changes. Setting a trimmed address up front does
 * not stop that, so the requests are cleaned as they leave: every value that is one of this site's addresses is cut back to its
 * path, keeping only campaign tags.
 *
 * The script installs the cleaning first and only then loads gtag.js, so no request can be sent before it is in place.
 */
export function analyticsInitScript(measurementId: string): string {
  const id = measurementId.replace(/[^A-Za-z0-9-]/g, "");
  return `
    (function () {
      var keep = /^(utm_(source|medium|campaign|term|content|id)|gclid|gbraid|wbraid)$/;
      var collector = /google-analytics\\.com|analytics\\.google\\.com|\\/(g|j|ccm)\\/collect|\\/measurement\\//;
      var site = window.location.hostname.replace(/^www\\./, '');

      // Analytics sometimes leaves the port out of an address, so a page is recognised by its host name alone.
      function isOurs(value) {
        var match = /^https?:\\/\\/(?:www\\.)?([^\\/?#:]+)/.exec(value);
        return match !== null && match[1] === site;
      }

      function decode(text) {
        try { return decodeURIComponent(text); } catch (e) { return text; }
      }
      function trim(address) {
        var bare = address.split('#')[0];
        var at = bare.indexOf('?');
        if (at < 0) return bare;
        var kept = bare.slice(at + 1).split('&').filter(function (pair) { return keep.test(decode(pair.split('=')[0])); });
        return bare.slice(0, at) + (kept.length ? '?' + kept.join('&') : '');
      }
      // Rewrites only the values that are addresses on this site; everything else is passed through byte for byte.
      function cleanQuery(query) {
        return query.split('&').map(function (pair) {
          var eq = pair.indexOf('=');
          if (eq < 0) return pair;
          var value = decode(pair.slice(eq + 1));
          if (!isOurs(value)) return pair;
          var trimmed = trim(value);
          return trimmed === value ? pair : pair.slice(0, eq + 1) + encodeURIComponent(trimmed);
        }).join('&');
      }
      function cleanAddress(address) {
        var at = address.indexOf('?');
        return at < 0 ? address : address.slice(0, at + 1) + cleanQuery(address.slice(at + 1));
      }
      function cleanBody(body) {
        return typeof body === 'string' ? body.split('\\n').map(function (line) {
          var end = line.charAt(line.length - 1) === '\\r' ? '\\r' : '';
          return cleanQuery(end ? line.slice(0, -1) : line) + end;
        }).join('\\n') : body;
      }
      function isCollector(address) { return collector.test(String(address).split('?')[0]); }

      var beacon = window.navigator.sendBeacon;
      if (beacon) {
        window.navigator.sendBeacon = function (address, body) {
          if (isCollector(address)) return beacon.call(window.navigator, cleanAddress(String(address)), cleanBody(body));
          return beacon.apply(window.navigator, arguments);
        };
      }
      var send = window.fetch;
      if (send) {
        window.fetch = function (input, init) {
          if ((typeof input === 'string' || input instanceof URL) && isCollector(input)) {
            var options = init;
            if (init && typeof init.body === 'string') {
              options = {};
              for (var key in init) options[key] = init[key];
              options.body = cleanBody(init.body);
            }
            return send.call(window, cleanAddress(String(input)), options);
          }
          return send.apply(window, arguments);
        };
      }
      var request = window.XMLHttpRequest && window.XMLHttpRequest.prototype;
      if (request) {
        var open = request.open;
        var push = request.send;
        request.open = function (method, address) {
          var args = Array.prototype.slice.call(arguments);
          this.__collector = isCollector(address);
          if (this.__collector) args[1] = cleanAddress(String(address));
          return open.apply(this, args);
        };
        request.send = function (body) {
          return push.call(this, this.__collector ? cleanBody(body) : body);
        };
      }

      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', '${id}');

      var script = window.document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=${id}';
      window.document.head.appendChild(script);
    })();
  `;
}
