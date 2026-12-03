// The address of our backend API
let API = "/api";

// variables
let currentPage = 1;
let totalPages = 1;
let editingId = null;
let selectedItem = null;

const limit = 9;

const categories = [
    "Electronics",
    "Personal Belongings",
    "Accessories",
    "Bags",
    "Clothing",
    "Academic Supplies"
];

document.addEventListener("DOMContentLoaded", function () {

    // container where item cards will appear
    const cards = document.getElementById("cards");

    // search form and search input
    const searchForm = document.getElementById("searchForm");
    const query = document.getElementById("query");

    //  filter form
    const filters = document.getElementById("filters");

    //  filter input
    const statusFilter = document.getElementById("status");
    const categoryFilter = document.getElementById("category");
    const colorFilter = document.getElementById("color");
    const locationFilter = document.getElementById("location");
    const fromFilter = document.getElementById("from");
    const toFilter = document.getElementById("to");
    const sortFilter = document.getElementById("sort");

    //  ranked search checkbox
    const ranked = document.getElementById("ranked");

    //  pagination buttons
    const prevButton = document.getElementById("prev");
    const nextButton = document.getElementById("next");

    // report form and popup windows
    const itemForm = document.getElementById("itemForm");
    const editor = document.getElementById("editor");
    const details = document.getElementById("details");

//error message element
const message = document.getElementById("message");




});