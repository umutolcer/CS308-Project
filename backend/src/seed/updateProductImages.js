const defaultCatalog = require('./catalog');

// The first version of the catalog used pictures from this address
const PLACEHOLDER = /^https:\/\/placehold\.co\//;

/*
 * Gives the products of an existing database their pictures from the catalog.
 *
 * Only placeholder pictures are replaced, and only imageUrl changes: stocks,
 * prices and pictures chosen by a product manager stay as they are. Nothing is
 * created, so running it again changes nothing.
 */
async function updateProductImages({ Product, products = defaultCatalog.products }) {
    if (!Product || typeof Product.updateOne !== 'function') {
        throw new TypeError('A Product model with updateOne is required');
    }

    let updated = 0;
    for (const { serialNumber, imageUrl } of products) {
        const result = await Product.updateOne(
            { serialNumber, imageUrl: PLACEHOLDER },
            { $set: { imageUrl } }
        );
        updated += result.modifiedCount;
    }

    return updated;
}

module.exports = updateProductImages;
