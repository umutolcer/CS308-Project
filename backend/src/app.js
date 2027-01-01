const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const { getAllowedOrigins } = require('./config/corsOptions');
const productRoutes = require('./routes/productRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const orderRoutes = require('./routes/orderRoutes');
const invoiceListRoutes = require('./routes/invoiceListRoutes');
const deliveryRoutes = require('./routes/deliveryRoutes');
const cartRoutes = require('./routes/cartRoutes');
const wishlistRoutes = require('./routes/wishlistRoutes');
const { productCommentRouter, commentRouter } = require('./routes/commentRoutes');

const app = express();

// Security headers, for example against guessing file types and framing
app.use(helmet());
app.use(cors({ origin: getAllowedOrigins() }));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/products/:id/comments', productCommentRouter);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/invoices', invoiceListRoutes);
app.use('/api/deliveries', deliveryRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/comments', commentRouter);

// Must stay after all routes
app.use(notFound);
app.use(errorHandler);

module.exports = app;
