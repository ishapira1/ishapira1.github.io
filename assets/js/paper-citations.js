(() => {
  for (const link of document.querySelectorAll(".paper-cite")) {
    const dialog = document.getElementById(link.getAttribute("aria-controls"));
    if (!dialog || !dialog.showModal) continue;

    const bibtex = dialog.querySelector(".paper-bibtex");
    const download = dialog.querySelector("[data-download-bib]");
    const copy = dialog.querySelector("[data-copy-bib]");
    const feedback = dialog.querySelector("[role=status]");

    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", event => {
      // Modified clicks and browsers without dialog support open the publication.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const file = new Blob([bibtex.textContent], {type: "application/x-bibtex;charset=utf-8"});
      download.href = URL.createObjectURL(file);
      feedback.textContent = "";
      dialog.showModal();
      copy.focus({preventScroll: true});
      dialog.scrollTop = 0;
      bibtex.scrollTop = 0;
    });

    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(bibtex.textContent);
        feedback.textContent = "BibTeX copied.";
      } catch {
        bibtex.focus();
        window.getSelection().selectAllChildren(bibtex);
        feedback.textContent = "BibTeX selected. Use your device’s Copy command.";
      }
    });

    dialog.querySelector("[data-close-citation]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      URL.revokeObjectURL(download.href);
      download.removeAttribute("href");
    });
  }
})();
