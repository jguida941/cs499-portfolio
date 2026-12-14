// Shared by the project gallery and the link preview on Home.
window.GalleryFilter = Object.freeze({
  read(address, categories) {
    const choice = new URL(address).searchParams.get("focus");
    return categories.includes(choice) ? choice : "all";
  },

  write(address, choice) {
    const link = new URL(address);
    if (choice === "all") link.searchParams.delete("focus");
    else link.searchParams.set("focus", choice);
    return link;
  },

  matches(category, choice) {
    return choice === "all" || category === choice;
  }
});
