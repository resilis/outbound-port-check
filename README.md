# outbound-port-check

A tiny Node.js app that reports which outbound mail ports (25, 465, 587) its host can reach. Open `/check`. It opens TCP connections to fixed hosts, at most once a minute, and sends no mail.

Open `/send` to time how fast it can send. It uploads 90 MB of zeros to Cloudflare's public speed test, at most once every five minutes.
