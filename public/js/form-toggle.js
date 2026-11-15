/*
For category:
Hides environmental section if biological radio button is pressed.
Hides biological section if environmental radio button is pressed.
*/

const bioSection = document.getElementById("bio_section");
const envSection = document.getElementById("env_section");
const categoryRadios = document.querySelectorAll('input[name="category"]');

function updateSections() {
  const selected = document.querySelector('input[name="category"]:checked');
  const isBio = selected && selected.value === "Biological";
  const isEnv = selected && selected.value === "Environmental";

  bioSection.hidden = !isBio;
  envSection.hidden = !isEnv;

  bioSection.disabled = !isBio;
  envSection.disabled = !isEnv;
}

categoryRadios.forEach(radio => radio.addEventListener("change", updateSections));


updateSections();