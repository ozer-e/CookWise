const API_BASE = "https://www.themealdb.com/api/json/v1/1";
const storage = {
  grocery: "cookwise_grocery",
  pantry: "cookwise_pantry",
  saved: "cookwise_saved"
};

const tabs = document.querySelectorAll(".tab");
const sections = document.querySelectorAll(".section");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const searchResults = document.getElementById("searchResults");
const searchStatus = document.getElementById("searchStatus");

const pantryInput = document.getElementById("pantryInput");
const addPantryBtn = document.getElementById("addPantryBtn");
const pantryList = document.getElementById("pantryList");
const suggestBtn = document.getElementById("suggestBtn");
const clearPantryBtn = document.getElementById("clearPantryBtn");
const pantryResults = document.getElementById("pantryResults");
const pantryStatus = document.getElementById("pantryStatus");

const groceryInput = document.getElementById("groceryInput");
const addGroceryBtn = document.getElementById("addGroceryBtn");
const clearPurchasedBtn = document.getElementById("clearPurchasedBtn");
const clearAllGroceryBtn = document.getElementById("clearAllGroceryBtn");
const groceryList = document.getElementById("groceryList");
const groceryStatus = document.getElementById("groceryStatus");

const modal = document.getElementById("modal");
const modalContent = document.getElementById("modalContent");
const closeModal = document.getElementById("closeModal");
const toast = document.getElementById("toast");

let groceryItems = [];
let pantryItems = [];
let savedRecipes = new Set();

const normalize = (value) => value.trim().toLowerCase();

const showToast = (message) => {
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 1800);
};

const saveState = () => {
  localStorage.setItem(storage.grocery, JSON.stringify(groceryItems));
  localStorage.setItem(storage.pantry, JSON.stringify(pantryItems));
  localStorage.setItem(storage.saved, JSON.stringify([...savedRecipes]));
};

const loadState = () => {
  try {
    const storedGrocery = JSON.parse(localStorage.getItem(storage.grocery) || "[]");
    const storedPantry = JSON.parse(localStorage.getItem(storage.pantry) || "[]");
    const storedSaved = JSON.parse(localStorage.getItem(storage.saved) || "[]");

    groceryItems = storedGrocery;
    pantryItems = storedPantry;
    savedRecipes = new Set(storedSaved);
  } catch (error) {
    groceryItems = [];
    pantryItems = [];
    savedRecipes = new Set();
  }
};

const setStatus = (element, message, isError = false) => {
  element.textContent = message;
  element.style.color = isError ? "#b00020" : "";
};

const clearStatus = (element) => {
  element.textContent = "";
  element.style.color = "";
};

const renderTabs = (target) => {
  tabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.target === target);
  });
  sections.forEach((section) => {
    section.classList.toggle("active", section.id === target);
  });
};

const createCard = (meal, extra) => {
  const card = document.createElement("article");
  card.className = "card";

  card.innerHTML = `
    <img src="${meal.strMealThumb}" alt="${meal.strMeal}" />
    <div class="card-body">
      <h3>${meal.strMeal}</h3>
      <p>${meal.strCategory || ""} ${meal.strArea ? "• " + meal.strArea : ""}</p>
      ${extra || ""}
      <button class="primary" data-id="${meal.idMeal}">View</button>
    </div>
  `;

  return card;
};

const renderSearchResults = (meals) => {
  searchResults.innerHTML = "";
  if (!meals || meals.length === 0) {
    setStatus(searchStatus, "No recipes found. Try another search term.");
    return;
  }
  clearStatus(searchStatus);
  meals.forEach((meal) => {
    const card = createCard(meal);
    card.querySelector("button").addEventListener("click", () => openRecipe(meal.idMeal));
    searchResults.appendChild(card);
  });
};

const fetchJson = async (url) => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Network response was not ok");
  }
  return response.json();
};

const searchRecipes = async () => {
  const query = searchInput.value.trim();
  if (!query) {
    setStatus(searchStatus, "Enter a recipe name to search.", true);
    return;
  }
  setStatus(searchStatus, "Searching recipes...");
  searchResults.innerHTML = "";

  try {
    const data = await fetchJson(`${API_BASE}/search.php?s=${encodeURIComponent(query)}`);
    renderSearchResults(data.meals);
  } catch (error) {
    setStatus(searchStatus, "We had trouble fetching recipes. Please try again.", true);
  }
};

const getIngredients = (meal) => {
  const list = [];
  for (let i = 1; i <= 20; i++) {
    const ingredient = meal[`strIngredient${i}`];
    const measure = meal[`strMeasure${i}`];
    if (ingredient && ingredient.trim()) {
      const line = `${measure ? measure.trim() : ""} ${ingredient.trim()}`.trim();
      list.push(line);
    }
  }
  return list;
};

const openRecipe = async (id) => {
  setStatus(searchStatus, "Loading recipe...");
  try {
    const data = await fetchJson(`${API_BASE}/lookup.php?i=${id}`);
    const meal = data.meals ? data.meals[0] : null;
    if (!meal) {
      setStatus(searchStatus, "Recipe details not found.", true);
      return;
    }
    renderModal(meal);
    clearStatus(searchStatus);
  } catch (error) {
    setStatus(searchStatus, "Could not load recipe details.", true);
  }
};

const renderModal = (meal) => {
  const ingredients = getIngredients(meal);
  const isSaved = savedRecipes.has(meal.idMeal);

  modalContent.innerHTML = `
    <div class="modal-content">
      <img src="${meal.strMealThumb}" alt="${meal.strMeal}" />
      <div>
        <h2>${meal.strMeal}</h2>
        <p>${meal.strCategory || ""} ${meal.strArea ? "• " + meal.strArea : ""}</p>
      </div>
      <div>
        <h3>Ingredients</h3>
        <ul class="ingredients">
          ${ingredients.map((item) => `<li>${item}</li>`).join("")}
        </ul>
      </div>
      <div>
        <h3>Instructions</h3>
        <p>${meal.strInstructions}</p>
      </div>
      <div class="pantry-actions">
        <button id="addIngredientsBtn" class="primary">Add Ingredients to Grocery List</button>
        <button id="saveRecipeBtn" class="ghost">${isSaved ? "Saved" : "Save Recipe"}</button>
      </div>
    </div>
  `;

  document.getElementById("addIngredientsBtn").addEventListener("click", () => {
    addIngredientsToGrocery(ingredients);
  });

  document.getElementById("saveRecipeBtn").addEventListener("click", (event) => {
    if (savedRecipes.has(meal.idMeal)) {
      savedRecipes.delete(meal.idMeal);
      event.target.textContent = "Save Recipe";
      showToast("Removed from saved recipes");
    } else {
      savedRecipes.add(meal.idMeal);
      event.target.textContent = "Saved";
      showToast("Recipe saved");
    }
    saveState();
  });

  openModal();
};

const openModal = () => {
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
};

const closeModalView = () => {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
};

const renderGrocery = () => {
  groceryList.innerHTML = "";
  if (groceryItems.length === 0) {
    setStatus(groceryStatus, "Your grocery list is empty.");
    return;
  }
  clearStatus(groceryStatus);
  groceryItems.forEach((item, index) => {
    const li = document.createElement("li");
    li.className = `grocery-item ${item.bought ? "bought" : ""}`;
    li.innerHTML = `
      <div class="grocery-left">
        <input type="checkbox" ${item.bought ? "checked" : ""} />
        <span>${item.text}</span>
      </div>
      <button class="ghost" data-index="${index}">Delete</button>
    `;
    li.querySelector("input").addEventListener("change", (event) => {
      groceryItems[index].bought = event.target.checked;
      saveState();
      renderGrocery();
    });
    li.querySelector("button").addEventListener("click", () => {
      groceryItems.splice(index, 1);
      saveState();
      renderGrocery();
    });
    groceryList.appendChild(li);
  });
};

const addGroceryItem = (text) => {
  const trimmed = text.trim();
  if (!trimmed) {
    return;
  }
  const normalized = normalize(trimmed);
  if (groceryItems.some((item) => normalize(item.text) === normalized)) {
    showToast("Item already in grocery list");
    return;
  }
  groceryItems.push({ text: trimmed, bought: false });
  saveState();
  renderGrocery();
};

const addIngredientsToGrocery = (ingredients) => {
  let added = 0;
  ingredients.forEach((ingredient) => {
    const normalized = normalize(ingredient);
    if (!groceryItems.some((item) => normalize(item.text) === normalized)) {
      groceryItems.push({ text: ingredient, bought: false });
      added += 1;
    }
  });
  saveState();
  renderGrocery();
  showToast(added > 0 ? `Added ${added} items` : "All items already in list");
};

const renderPantry = () => {
  pantryList.innerHTML = "";
  if (pantryItems.length === 0) {
    pantryList.innerHTML = "<span class=\"status\">No pantry items yet.</span>";
    return;
  }
  pantryItems.forEach((item, index) => {
    const pill = document.createElement("span");
    pill.className = "pill";
    pill.innerHTML = `${item} <button data-index="${index}">×</button>`;
    pill.querySelector("button").addEventListener("click", () => {
      pantryItems.splice(index, 1);
      saveState();
      renderPantry();
    });
    pantryList.appendChild(pill);
  });
};

const addPantryItem = (value) => {
  const trimmed = value.trim();
  if (!trimmed) {
    return;
  }
  const normalized = normalize(trimmed);
  if (pantryItems.some((item) => normalize(item) === normalized)) {
    showToast("Pantry item already added");
    return;
  }
  pantryItems.push(trimmed);
  saveState();
  renderPantry();
};

const renderPantryResults = (recipes) => {
  pantryResults.innerHTML = "";
  if (recipes.length === 0) {
    setStatus(pantryStatus, "No matching recipes found. Try adding more pantry items.");
    return;
  }
  clearStatus(pantryStatus);
  recipes.forEach((recipe) => {
    const extra = `<p>Matches ${recipe.matches} pantry item${recipe.matches > 1 ? "s" : ""}</p>`;
    const card = createCard(recipe.meal, extra);
    card.querySelector("button").addEventListener("click", () => openRecipe(recipe.meal.idMeal));
    pantryResults.appendChild(card);
  });
};

const suggestRecipes = async () => {
  if (pantryItems.length === 0) {
    setStatus(pantryStatus, "Add at least one pantry item first.", true);
    return;
  }
  setStatus(pantryStatus, "Finding recipes that match your pantry...");
  pantryResults.innerHTML = "";

  try {
    const requests = pantryItems.map((item) =>
      fetchJson(`${API_BASE}/filter.php?i=${encodeURIComponent(item)}`)
        .then((data) => ({ ingredient: item, meals: data.meals || [] }))
        .catch(() => ({ ingredient: item, meals: [] }))
    );

    const results = await Promise.all(requests);
    const recipeMap = new Map();

    results.forEach((result) => {
      result.meals.forEach((meal) => {
        if (!recipeMap.has(meal.idMeal)) {
          recipeMap.set(meal.idMeal, { meal, matches: 0 });
        }
        recipeMap.get(meal.idMeal).matches += 1;
      });
    });

    const scored = [...recipeMap.values()]
      .sort((a, b) => b.matches - a.matches)
      .slice(0, 12);

    renderPantryResults(scored);
  } catch (error) {
    setStatus(pantryStatus, "We could not fetch pantry suggestions. Try again soon.", true);
  }
};

const initEvents = () => {
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => renderTabs(tab.dataset.target));
  });

  searchBtn.addEventListener("click", searchRecipes);
  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      searchRecipes();
    }
  });

  addGroceryBtn.addEventListener("click", () => {
    addGroceryItem(groceryInput.value);
    groceryInput.value = "";
  });

  groceryInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      addGroceryItem(groceryInput.value);
      groceryInput.value = "";
    }
  });

  clearPurchasedBtn.addEventListener("click", () => {
    groceryItems = groceryItems.filter((item) => !item.bought);
    saveState();
    renderGrocery();
  });

  clearAllGroceryBtn.addEventListener("click", () => {
    groceryItems = [];
    saveState();
    renderGrocery();
  });

  addPantryBtn.addEventListener("click", () => {
    addPantryItem(pantryInput.value);
    pantryInput.value = "";
  });

  pantryInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      addPantryItem(pantryInput.value);
      pantryInput.value = "";
    }
  });

  clearPantryBtn.addEventListener("click", () => {
    pantryItems = [];
    saveState();
    renderPantry();
    pantryResults.innerHTML = "";
    clearStatus(pantryStatus);
  });

  suggestBtn.addEventListener("click", suggestRecipes);

  closeModal.addEventListener("click", closeModalView);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      closeModalView();
    }
  });
};

const init = () => {
  loadState();
  renderGrocery();
  renderPantry();
  initEvents();
};

init();
