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
  "Academic Supplies",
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
    // remember the curren value
    const oldValue = select.value;
    select.innerHTML = "";
    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = placeholder;
    select.appendChild(defaultOption);

    // Go through the array of values
    for (let value of values) {
      //  new option
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      // add  option to  dropdown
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

      // add to the category dropdown
      addOptions(categoryFilter, data.categories, "All categories");

      // add to the color dropdown
      addOptions(colorFilter, data.colors, "All colors");

      // add to the location dropdown
      addOptions(locationFilter, data.locations, "All locations");

      // get the category dropdown from the report form
      const formCategory = itemForm.elements.category;

      // add the categories to the report form
      addOptions(formCategory, data.categories, "Select a category");
    } catch (error) {
      console.log(error);
    }
  }

  // LOAD ITEMS:

  async function loadItems() {
    //  loading message
    cards.innerHTML = "<p>Loading items...</p>";

    // xlear prev error messages
    message.textContent = "";

    try {
      //  search bar text
      const searchText = query.value.trim();
      // store the returned items
      let items = [];

      // toal number of results
      let total = 0;

      //  if the user selected ranked search
      if (ranked.checked === true && searchText !== "") {
        // search query parameters
        const params = new URLSearchParams();
        params.set("q", searchText);
        // request up to 100 matching records
        params.set("limit", 100);

        // status filter
        if (statusFilter.value !== "") {
          params.set("status", statusFilter.value);
        }

        // send a GET to the ranked search
        const result = await request("/search?" + params.toString());
        // save the search results
        items = result.data;
        // add the rest of filters
        items = filterRankedItems(items);
        // total matching items
        total = items.length;
        // total number of pages
        totalPages = Math.ceil(total / limit);

        // Has to have min one page
        if (totalPages === 0) {
          totalPages = 1;
        }
        // its the current page
        if (currentPage > totalPages) {
          currentPage = totalPages;
        }
        // calculate where the current page starts
        const start = (currentPage - 1) * limit;
        // calculate where the current page ends
        const end = start + limit;
        // keep the items for the current page
        items = items.slice(start, end);
        // Disable sorting because ranked search
        sortFilter.disabled = true;
      } else {
        // NOT RANKED:
        sortFilter.disabled = false;
        // GET request
        const params = new URLSearchParams();
        // wanted page
        params.set("page", currentPage);
        // how much items u want
        params.set("limit", limit);

        // Split a value such as "date:desc"
        // into ["date", "desc"]
        const sortValues = sortFilter.value.split(":");
        //  field used for sorting
        params.set("sort", sortValues[0]);
        //  sorting order
        params.set("order", sortValues[1]);
        //  if it is not empty: add the search text
        if (searchText !== "") {
          params.set("q", searchText);
        }
        //  add the selected status
        if (statusFilter.value !== "") {
          params.set("status", statusFilter.value);
        }
        //  add the selected category
        if (categoryFilter.value !== "") {
          params.set("category", categoryFilter.value);
        }
        //  add the selected color
        if (colorFilter.value !== "") {
          params.set("color", colorFilter.value);
        }
        //  add the selected location
        if (locationFilter.value !== "") {
          params.set("location", locationFilter.value);
        }
        // add the starting date
        if (fromFilter.value !== "") {
          params.set("from", fromFilter.value);
        }
        // add the ending date
        if (toFilter.value !== "") {
          params.set("to", toFilter.value);
        }

        // Send the GET with ALL selected filters
        const result = await request("/items?" + params.toString());

        // items array  from the response
        items = result.data;
        // otal number of matches
        total = result.meta.total;
        //total number of pages
        totalPages = result.meta.totalPages;

        if (currentPage > totalPages) {
          // go to last available page
          currentPage = totalPages;

          // Load the right page
          await loadItems();
          // Stop the function
          return;
        }
      }

      // display the items
      displayItems(items);

      // display the number of matching items
      document.getElementById("resultCount").textContent =
        total + " items found";

      // update pagination buttons
      updatePagination();
    } catch (error) {
      // remove the loading message
      cards.innerHTML = "";
      // show the error to the user
      message.textContent = "Unable to load items: " + error.message;

      // Disable pagination
      prevButton.disabled = true;
      nextButton.disabled = true;

      console.log(error);
    }
  }
  // DISPLAY ITEMS:

  function displayItems(items) {
    // clear html cards
    cards.innerHTML = "";
    //  no matching items
    if (items.length === 0) {
      cards.innerHTML = "<p>No matching items found.</p>";
      // Stop
      return;
    }

    // go through every item in the array
    for (let item of items) {
      // article for the items
      const card = document.createElement("article");
      // Add the css class
      card.classList.add("item");
      let statusClass = "";
      if (item.status === "Found") {
        statusClass = "found";
      }

      //asd the items info into the card
     card.innerHTML = `
    <div class="card-head">
        <span class="tag tag-${escapeHTML(statusClass)}">
            ${escapeHTML(item.status)}
        </span>
    </div>

    <h3 class="card-title">
        ${escapeHTML(item.name)}
    </h3>

    <p class="card-meta">
        ${escapeHTML(item.category)} · ${escapeHTML(item.color)}
    </p>

    <ul class="card-facts">
        <li>
            <span>Location</span>
            ${escapeHTML(item.location)}
        </li>

        <li>
            <span>Date</span>
            ${escapeHTML(item.date)}
        </li>
    </ul>

    <button class="outline" type="button">
        View details
    </button>
`;
      // get card button
      const button = card.querySelector("button");

      button.addEventListener("click", function () {
        // show the details of this item
        viewItem(item.id);
      });

      // add card to the website
      cards.appendChild(card);
    }
  }

  // UPDATE the PAGINATION:
  function updatePagination() {
    document.getElementById("pageLabel").textContent =
      "Page " + currentPage + " of " + totalPages;

    // disable previous if u are on the first page
    if (currentPage === 1) {
      prevButton.disabled = true;
    } else {
      prevButton.disabled = false;
    }
    // disable xext if u are on the last page
    if (currentPage === totalPages) {
      nextButton.disabled = true;
    } else {
      nextButton.disabled = false;
    }
  }

  // when u click the previous button
  prevButton.addEventListener("click", function () {
    if (currentPage > 1) {
      // decrease the page number
      currentPage = currentPage - 1;
      // previous page
      loadItems();
    }
  });

  // when u click the next button
  nextButton.addEventListener("click", function () {
    if (currentPage < totalPages) {
      // increase the page number
      currentPage = currentPage + 1;
      // next page
      loadItems();
    }
  });

    // FILTER RANKED ITEMS:

  function filterRankedItems(items) {
    // array for the matching items
    let filteredItems = [];

    // go through every item
    for (let item of items) {
      let matches = true;

      // check the category
      if (categoryFilter.value !== "") {
        if (item.category !== categoryFilter.value) {
          matches = false;
        }
      }

      // check the color
      if (colorFilter.value !== "") {
        if (item.color !== colorFilter.value) {
          matches = false;
        }
      }

      // check the location
      if (locationFilter.value !== "") {
        if (item.location !== locationFilter.value) {
          matches = false;
        }
      }

      // check the starting date
      if (fromFilter.value !== "") {
        if (item.date < fromFilter.value) {
          matches = false;
        }
      }

      // check the ending date
      if (toFilter.value !== "") {
        if (item.date > toFilter.value) {
          matches = false;
        }
      }

      // if it matches all the filters
      if (matches === true) {
        filteredItems.push(item);
      }
    }

    return filteredItems;
  }

  // SEARCH AND FILTERS:

  // when the search form is submitted
  searchForm.addEventListener("submit", function (event) {
    // prevent page refresh
    event.preventDefault();

    currentPage = 1;
    loadItems();
  });

  // when the filters are submitted
  filters.addEventListener("submit", function (event) {
    event.preventDefault();

    currentPage = 1;
    loadItems();
  });

  // when ranked search is checked or unchecked
  ranked.addEventListener("change", function () {
    currentPage = 1;
    loadItems();
  });

  // reset the filters
  const resetButton = document.getElementById("reset");

  resetButton.addEventListener("click", function () {
    filters.reset();

    // clear the search bar
    query.value = "";

    currentPage = 1;
    loadItems();
  });

  // VIEW ITEM DETAILS:

  async function viewItem(id) {
    try {
      // GET the item using its id
      const item = await request("/items/" + id);
      // save the selected item
      selectedItem = item;

      const detailBody = document.getElementById("detailBody");

      // add the items info to the popup
      detailBody.innerHTML = `
        <h3>${escapeHTML(item.name)}</h3>

        <p>
          <strong>ID:</strong>
          ${escapeHTML(item.id)}
        </p>

        <p>
          <strong>Status:</strong>
          ${escapeHTML(item.status)}
        </p>

        <p>
          <strong>Category:</strong>
          ${escapeHTML(item.category)}
        </p>

        <p>
          <strong>Color:</strong>
          ${escapeHTML(item.color)}
        </p>

        <p>
          <strong>Location:</strong>
          ${escapeHTML(item.location)}
        </p>

        <p>
          <strong>Date:</strong>
          ${escapeHTML(item.date)}
        </p>

        <p>
          <strong>Description:</strong>
          ${escapeHTML(item.description)}
        </p>
      `;

      // clear prev errors
      document.getElementById("detailError").textContent = "";

      // open the popup
      details.showModal();

    } catch (error) {
      message.textContent = error.message;
      console.log(error);
    }
  }

  // REPORT AN ITEM:

  const reportButton = document.getElementById("report");

  reportButton.addEventListener("click", function () {
    // clear the form
    itemForm.reset();

    // not editing an item
    editingId = null;

    // change the title of the form
    document.getElementById("formTitle").textContent =
      "Report an item";

    // clear prev errors
    document.getElementById("formError").textContent = "";

    // get todays date (YYYY-MM-DD)
    const today = new Date().toISOString().split("T")[0];

    // default date
    itemForm.elements.date.value = today;

    // user cant choose a future date
    itemForm.elements.date.max = today;

    // open the form
    editor.showModal();
  });

  // EDIT AN ITEM:

  const editButton = document.getElementById("edit");

  editButton.addEventListener("click", function () {
    // if no item was selected
    if (selectedItem === null) {
      return;
    }

    // save the id of the item we are editing
    editingId = selectedItem.id;

    // close the details popup
    details.close();

    // change the form title
    document.getElementById("formTitle").textContent =
      "Edit item";

    // clear prev errors
    document.getElementById("formError").textContent = "";

    // max date
    const today = new Date().toISOString().split("T")[0];
    itemForm.elements.date.max = today;

    // add the items current info to the form
    itemForm.elements.name.value = selectedItem.name;
    itemForm.elements.category.value = selectedItem.category;
    itemForm.elements.color.value = selectedItem.color;
    itemForm.elements.location.value = selectedItem.location;
    itemForm.elements.description.value = selectedItem.description;
    itemForm.elements.date.value = selectedItem.date;
    itemForm.elements.status.value = selectedItem.status;

    // open the form
    editor.showModal();
  });

  // SAVE AN ITEM:

  itemForm.addEventListener("submit", async function (event) {
    // prevent page refresh
    event.preventDefault();

    const formError = document.getElementById("formError");
    const saveButton = document.getElementById("save");

    // clear prev errors
    formError.textContent = "";

    // disable button while saving
    saveButton.disabled = true;

    // get all the values from the form
    const item = {
      name: itemForm.elements.name.value.trim(),
      category: itemForm.elements.category.value,
      color: itemForm.elements.color.value.trim(),
      location: itemForm.elements.location.value.trim(),
      description: itemForm.elements.description.value.trim(),
      date: itemForm.elements.date.value,
      status: itemForm.elements.status.value
    };

    try {
      // default: creating a new item
      let endpoint = "/items";
      let method = "POST";

      // if we are editing an item
      if (editingId !== null) {
        endpoint = "/items/" + editingId;
        method = "PUT";
      }

      // send the item to the backend
      await request(endpoint, {
        method: method,
        headers: {
          "Content-Type": "application/json"
        },

        // convert the object to JSON
        body: JSON.stringify(item)
      });

      // close the form
      editor.close();

      // go back to first page
      currentPage = 1;

      // reload the data
      await refresh();

    } catch (error) {
      // show the error in the form
      formError.textContent = error.message;
      console.log(error);

    } finally {
      // enable the button again
      saveButton.disabled = false;
    }
  });

  // DELETE AN ITEM:

  const deleteButton = document.getElementById("remove");

  deleteButton.addEventListener("click", async function () {
    // if no item was selected
    if (selectedItem === null) {
      return;
    }

    // ask the user before deleting
    const answer = confirm(
      "Are you sure you want to delete this item?"
    );

    // if the user clicks cancel
    if (answer === false) {
      return;
    }

    // disable the button while deleting
    deleteButton.disabled = true;

    try {
      // send DELETE request
      await request("/items/" + selectedItem.id, {
        method: "DELETE"
      });

      // close the popup
      details.close();

      // no item selected anymore
      selectedItem = null;

      // reload the data
      await refresh();

    } catch (error) {
      document.getElementById("detailError").textContent =
        error.message;

      console.log(error);

    } finally {
      deleteButton.disabled = false;
    }
  });

  // CLOSE POPUPS:

  // get all the close buttons
  const closeButtons = document.querySelectorAll(".close");

  // go through each close button
  for (let button of closeButtons) {
    button.addEventListener("click", function () {
      // get the popup the button is inside of
      const dialog = button.closest("dialog");

      // close it
      dialog.close();
    });
  }

  // LOAD STATISTICS:

  async function loadStatistics() {
    try {
      // GET statistics from the backend
      const data = await request("/evaluation");

      // total number of items
      const total = data.totalRecords;

      let lost = 0;
      let found = 0;

      // total lost items
      if (data.byStatus.Lost) {
        lost = data.byStatus.Lost;
      }

      // total found items
      if (data.byStatus.Found) {
        found = data.byStatus.Found;
      }

      const summary = document.getElementById("summary");

      // add the statistics to the html
      summary.innerHTML = `
        <div class="stat">
          <span>Total reports</span>
          <strong>${total}</strong>
        </div>

        <div class="stat">
          <span>Lost items</span>
          <strong>${lost}</strong>
        </div>

        <div class="stat">
          <span>Found items</span>
          <strong>${found}</strong>
        </div>
      `;

      // CATEGORY CHART:

      const chart = document.getElementById("chart");

      // clear prev chart
      chart.innerHTML = "";

      // go through each category
      for (let category in data.byCategory) {
        // total items in the category
        const count = data.byCategory[category];

        let percentage = 0;

        // calculate the percentage
        if (total > 0) {
          percentage = (count / total) * 100;
        }

        // create a row for the category
        const row = document.createElement("div");

        // add css class
        row.classList.add("bar-row");

        // add the category, bar and total
        row.innerHTML = `
          <span>${escapeHTML(category)}</span>

          <div class="track">
            <div class="bar" style="width: ${percentage}%">
            </div>
          </div>

          <span>${count}</span>
        `;

        // add row to chart
        chart.appendChild(row);
      }

    } catch (error) {
      document.getElementById("chart").textContent =
        "Unable to load statistics: " + error.message;

      console.log(error);
    }
  }

  // resfresh EVERYTHING:

  async function refresh() {
    await loadFilters();
    await loadItems();
    await loadStatistics();
  }

  // so it shows up
  refresh();

});
