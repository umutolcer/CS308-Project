const nodemailer = require('nodemailer');
const Wishlist = require('../models/Wishlist');
const User = require('../models/User');
const { readSmtpConfig } = require('./invoiceEmail');

/*
 * Tells every customer whose wish list contains a product that became cheaper.
 * One email per customer, listing only their own products. A failed email does
 * not stop the others and never undoes the discount.
 *
 * Returns how many customers were emailed.
 */
async function notifyWishlists(
  products,
  { WishlistModel = Wishlist, UserModel = User, createTransport = nodemailer.createTransport } = {}
) {
  if (products.length === 0) return 0;

  const byId = new Map(products.map((p) => [String(p._id), p]));
  const entries = await WishlistModel.find({ product: { $in: [...byId.keys()] } }).lean();
  if (entries.length === 0) return 0;

  const wanted = new Map();
  for (const { user, product } of entries) {
    const key = String(user);
    if (!wanted.has(key)) wanted.set(key, []);
    wanted.get(key).push(byId.get(String(product)));
  }

  const users = await UserModel.find({ _id: { $in: [...wanted.keys()] } }).select('name email').lean();
  const config = readSmtpConfig();
  const transport = createTransport(config.options);

  const results = await Promise.allSettled(
    users.map((user) => {
      const lines = wanted
        .get(String(user._id))
        .map((p) => `- ${p.name}: ${p.price} TL (was ${p.listPrice} TL, ${p.discountRate}% off)`);
      return transport.sendMail({
        from: config.from,
        to: { address: user.email },
        subject: 'A product on your wish list is on sale',
        text: `Hello ${user.name},\n\n${lines.join('\n')}\n`,
      });
    })
  );

  const failed = results.filter((r) => r.status === 'rejected').length;
  if (failed) console.error(`Discount email failed for ${failed} customer(s)`);
  return results.length - failed;
}

module.exports = { notifyWishlists };
