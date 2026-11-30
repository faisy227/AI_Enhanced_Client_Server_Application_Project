const cors = require('cors');
const path = require('path')
// get express
const express = require('express')
const app = express();
// import data
const items = require("./data/items.json");



// get variables from .env file
// = true OR this
const PORT = process.env.PORT || 8000;
// cors: origin is an ARRAY of all domain that can be used
app.use(cors({
    origin: [
        'http://127.0.0.1:5500',
        'http://localhost:8000'
    ]
}))

console.log(items);
console.log("Total records:", items.length);

// middlewear
app.use(express.json())
// imports ALL FILES from public:
app.use(express.static(path.join(__dirname, "public")));  // 2 static:    /style.css, /logo.png


app.get('/', (req, res) => {
     // This sends: public/index.html 
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
})
// route for getting
app.get('/api/items', (req, res) => {
    res.send(items)
})
// for searching smart
app.get('/api/search', (req, res) => {
    res.send(items)
})

// for grading/tetsing
app.get('/api/evaluation', (req, res) => {
    res.send(items)
})
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
})
