const fs = require('fs/promises');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'data', 'items.json');

async function loadItems() {
    const contents = await fs.readFile(DATA_FILE, 'utf8');
    return JSON.parse(contents);
}

let writeQueue = Promise.resolve();

function saveItems(items) {
    const contents = JSON.stringify(items, null, 4);

    const write = writeQueue.then(async () => {
        const tmp = DATA_FILE + '.tmp';
        await fs.writeFile(tmp, contents);
        await fs.rename(tmp, DATA_FILE);
    });

    writeQueue = write.catch(() => {});
    return write;
}

module.exports = { loadItems, saveItems };