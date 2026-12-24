# outbound-port-check

A tiny Node.js app that reports which outbound mail ports (25, 465, 587) its host can reach. Open `/check`. It opens TCP connections to fixed hosts, at most once a minute, and sends no mail.
