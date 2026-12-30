# Our money

A calm place for a household's bills, spending, debts, income and ideas.

Bills, spending, debts, income and balances stay in the browser on that device. They are never sent anywhere. When a debt is in another currency, the page looks up the day's exchange rates from open.er-api.com; that request carries no numbers from the tracker, and a rate typed by hand always wins. Clearing the browser's data removes it, so download a backup from Settings (tap the paint mark, top left) now and then.

Plain HTML, CSS and JavaScript. No build step.

## The AI parts

Two buttons use a free AI, and only when pressed: "Ask AI for blocks that fit" sends the idea's name, kind and block names, and the question button sends what is typed in that chat. Neither can see the numbers in the tracker, and nothing sent is stored or logged by the service. Plain sums are worked out on the device.

`worker/` is that service, a small Cloudflare Worker. It has no key, answers only this page, and stops for the day before the free allowance runs out.
