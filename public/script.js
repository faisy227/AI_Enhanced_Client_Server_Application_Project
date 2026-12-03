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

    // sends requests to server
    async function request(endpoint, options = {}) {
        const response = await fetch(API + endpoint, options);
        // successful: but there is no data to return
        if (response.status === 204) {
            // exit
            return null;
        }

        // Convert the response from JSON into a JavaScript object
        const data = await response.json();

        // unsuccessful
        if (response.ok === false) {
            // error message
            let errorMessage = data.error.message;
            // return an error
            throw new Error(errorMessage);
        }
        // Return the data if the request was successful
        return data;
    }


    // This function prevents user input from
    // putting html into favles
    function escapeHTML(value) {
        const div = document.createElement("div");
        div.textContent = value;
        return div.innerHTML;
    }


//  adds dropdown options
function addOptions(select, values, placeholder) {

    // Remember the currently selected value
    const oldValue = select.value;
    select.innerHTML = "";
    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = placeholder;
    select.appendChild(defaultOption);

    // Loop through the array of values
    for (let value of values) {
        // Create a new option
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value;
        // Add the option to the dropdown
        select.appendChild(option);
    }

    // Re add previously selected value 
    if (values.includes(oldValue)) {
        select.value = oldValue;
    }
}


// Get categories, colors and locations from the backend
async function loadFilters() {

    try {

        const data = await request("/meta");

        // Add to the category dropdown
        addOptions(
            categoryFilter,
            data.categories,
            "All categories"
        );

        // Add to the color dropdown
        addOptions(
            colorFilter,
            data.colors,
            "All colors"
        );

        // Add to the location dropdown
        addOptions(
            locationFilter,
            data.locations,
            "All locations"
        );

        // Get the category dropdown inside the report form
        const formCategory = itemForm.elements.category;

        // Add the categories to the report form
        addOptions(
            formCategory,
            data.categories,
            "Select a category"
        );

    } catch (error) {
        console.log(error);
    }
}

});