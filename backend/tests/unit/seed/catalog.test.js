const fs = require('fs');
const path = require('path');

const mongoose = require('mongoose');
const Category = require('../../../src/models/Category');
const Product = require('../../../src/models/Product');
const { categories, products } = require('../../../src/seed/catalog');

describe('seed catalog', () => {
    test('contains five unique categories', () => {
        expect(categories).toHaveLength(5);
        expect(new Set(categories).size).toBe(categories.length);
    });

    test('contains twenty products', () => {
        expect(products).toHaveLength(20);
    });

    test('uses every category and contains no unknown category', () => {
        const usedCategories = new Set(
            products.map((product) => product.categoryName)
        );

        expect(usedCategories).toEqual(new Set(categories));
    });

    test('contains unique product serial numbers', () => {
        const serialNumbers = products.map(
            (product) => product.serialNumber
        );

        expect(new Set(serialNumbers).size).toBe(serialNumbers.length);
    });

    test('contains at least one out-of-stock product', () => {
        expect(
            products.some((product) => product.quantityInStock === 0)
        ).toBe(true);
    });

    test('gives every product its own picture that exists in the frontend', () => {
        const publicFolder = path.join(__dirname, '../../../../frontend/public');

        for (const product of products) {
            expect(product.imageUrl).toMatch(/^\/images\/products\/[a-z0-9-]+\.svg$/);
            expect(fs.existsSync(path.join(publicFolder, product.imageUrl))).toBe(true);
        }

        const imageUrls = products.map((product) => product.imageUrl);
        expect(new Set(imageUrls).size).toBe(products.length);
    });

    test('keeps every product cost at or below its selling price', () => {
        for (const product of products) {
            expect(product.cost).toBeLessThanOrEqual(product.price);
        }
    });

    test('matches the existing Category and Product schemas', () => {
        for (const name of categories) {
            const category = new Category({ name });
            expect(category.validateSync()).toBeUndefined();
        }

        for (const catalogProduct of products) {
            const { categoryName, ...productData } = catalogProduct;
            const product = new Product({
                ...productData,
                category: new mongoose.Types.ObjectId(),
            });

            expect(categoryName).toBeTruthy();
            expect(product.validateSync()).toBeUndefined();
        }
    });
});
