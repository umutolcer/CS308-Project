const updateProductImages = require('../../../src/seed/updateProductImages');
const { products } = require('../../../src/seed/catalog');

const catalog = [
    { serialNumber: 'A-1', imageUrl: '/images/products/a.svg', price: 100, quantityInStock: 5 },
    { serialNumber: 'B-1', imageUrl: '/images/products/b.svg', price: 200, quantityInStock: 7 },
];

describe('updateProductImages', () => {
    test('changes only the picture, never the stock or the price', async () => {
        const Product = { updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }) };

        await expect(updateProductImages({ Product, products: catalog })).resolves.toBe(2);

        expect(Product.updateOne).toHaveBeenCalledTimes(2);
        expect(Product.updateOne).toHaveBeenNthCalledWith(
            1,
            expect.objectContaining({ serialNumber: 'A-1' }),
            { $set: { imageUrl: '/images/products/a.svg' } }
        );
    });

    test('looks only for the old placeholder pictures', async () => {
        const Product = { updateOne: jest.fn().mockResolvedValue({ modifiedCount: 0 }) };

        await expect(updateProductImages({ Product, products: catalog })).resolves.toBe(0);

        const { imageUrl: pattern } = Product.updateOne.mock.calls[0][0];
        expect('https://placehold.co/600x400/png?text=iPhone%2016').toMatch(pattern);
        expect('https://example.com/phone.jpg').not.toMatch(pattern);
        expect('/images/products/a.svg').not.toMatch(pattern);
    });

    test('uses the whole catalog by default', async () => {
        const Product = { updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }) };

        await expect(updateProductImages({ Product })).resolves.toBe(products.length);
    });

    test('stops when the database fails', async () => {
        const Product = { updateOne: jest.fn().mockRejectedValue(new Error('offline')) };

        await expect(updateProductImages({ Product, products: catalog })).rejects.toThrow('offline');
        expect(Product.updateOne).toHaveBeenCalledTimes(1);
    });

    test('requires a Product model', async () => {
        await expect(updateProductImages({})).rejects.toThrow(TypeError);
    });
});
