const correctPassword = "kriti2004"; // change your password

const passwordContainer = document.getElementById("password-container");
const galleryContainer = document.getElementById("gallery-container");
const submitBtn = document.getElementById("submit-btn");
const passwordInput = document.getElementById("password-input");
const errorMessage = document.getElementById("error-message");
const logoutBtn = document.getElementById("logout-btn");
const gallery = document.getElementById("gallery");

const modal = document.querySelector(".modal");
const modalImg = document.getElementById("modal-img");
const modalVideo = document.getElementById("modal-video");
const modalCaption = document.getElementById("modal-caption");
const closeModal = document.querySelector(".close");

const musicBtn = document.getElementById("music-btn");
const music = document.getElementById("bg-music");

// Fade-in Music
/**
 * Gradually raise an audio element's volume from zero.
 * @param {HTMLAudioElement} audio
 * @param {number} targetVolume
 * @param {number} step
 * @param {number} interval
 * @returns {void}
 */
function fadeInMusic(audio, targetVolume = 0.5, step = 0.05, interval = 200) {
  audio.volume = 0;
  audio.play().then(() => {
    let current = 0;
    const fade = setInterval(() => {
      current += step;
      if (current >= targetVolume) {
        audio.volume = targetVolume;
        clearInterval(fade);
      } else {
        audio.volume = current;
      }
    }, interval);
  }).catch(err => console.log("Autoplay blocked:", err));
}

// Unlock Gallery
submitBtn.addEventListener("click", () => {
  if (passwordInput.value === correctPassword) {
    passwordContainer.style.display = "none";
    galleryContainer.style.display = "block";
    errorMessage.style.display = "none";
    fadeInMusic(music);
  } else {
    errorMessage.style.display = "block";
  }
});

// Lock Gallery
logoutBtn.addEventListener("click", () => {
  galleryContainer.style.display = "none";
  passwordContainer.style.display = "block";
  passwordInput.value = "";
  music.pause();
});

// Gallery Items (mix of photos & videos)
const items = [
  
  { type: "image", src: "photos/21.jpg", caption: "Our first memory ❤️" },
  { type: "image",src: "photos/12.jpg", caption: "My favorite smile 😍" },
  { type: "image", src: "photos/15.jpg", caption: "A perfect day 🌸" },
  { type: "image", src: "photos/5.jpg", caption: "Forever us 💕" },
  { type: "image", src: "photos/19.jpg", caption: "first biryani with ❤️" },
  { type: "image", src: "photos/11.jpg", caption: "din mast tha but bhaiya ko dekh kar 😨" },
  { type: "image", src: "photos/10.jpg", caption: "But last ek cha photo and moment mila and yaad hai wo kiss😘😍" },
  { type: "image", src: "photos/9.jpg", caption: "Daar ka enam bohat acha tha lakin 😍😘" },
  { type: "image", src: "photos/2.jpg", caption: "Kab dakhenga ga tumhai is dress main ❤️" },
  { type: "image", src: "photos/14.jpg", caption: "Wo ve kya din tha yaar💕👌👌❤️" },
  { type: "image", src: "photos/20.jpg", caption: "Tumhara birthday ka din❤️😊" },
  { type: "image", src: "photos/16.jpg", caption: "Forever us 💕" },
  { type: "image", src: "photos/17.jpg", caption: "AIIMS 💉 ❤️" },
  { type: "image", src: "photos/18.jpg", caption: "Addhar 💾" },
  { type: "image", src: "photos/13.jpg", caption: "Valentine week with my mio amore ❤️" },
  { type: "video", src: "photos/22v.mp4", caption: "click to play 😘😘" },
  { type: "image", src: "photos/3.jpg", caption: "7th Nov a heaven of my life 😍🤩🤗" },
  { type: "image", src: "photos/4.jpg", caption: "Biryani with ❤️ and Afrin lakin Afrin sab photo delete kar di😨😒 " },
  { type: "image", src: "photos/5.jpg", caption: "Biryani date " },
  { type: "image", src: "photos/6.jpg", caption: "! year anniversary 😊😊" },
  { type: "image", src: "photos/7.jpg", caption: "My princess ❤️👑" },
  { type: "image", src: "photos/1.jpg", caption: "Romance in Hooghly Ghat🤗😚" }
];

// Create Gallery
items.forEach(item => {
  const div = document.createElement("div");
  div.classList.add("gallery-item");

  let mediaElement;
  if (item.type === "image") {
    mediaElement = document.createElement("img");
    mediaElement.src = item.src;
  } else if (item.type === "video") {
    mediaElement = document.createElement("video");
    mediaElement.src = item.src;
    mediaElement.muted = true;
  }

  mediaElement.alt = item.caption;
  mediaElement.dataset.caption = item.caption;

  const caption = document.createElement("p");
  caption.textContent = item.caption;

  div.appendChild(mediaElement);
  div.appendChild(caption);
  gallery.appendChild(div);

  // Click to open modal
  mediaElement.addEventListener("click", () => {
    modal.style.display = "block";
    modalCaption.textContent = item.caption;

    if (item.type === "image") {
      modalImg.style.display = "block";
      modalVideo.style.display = "none";
      modalImg.src = item.src;
    } else {
      modalImg.style.display = "none";
      modalVideo.style.display = "block";
      modalVideo.src = item.src;
      modalVideo.play();
    }
  });
});

// Close Modal
closeModal.addEventListener("click", () => {
  modal.style.display = "none";
  modalVideo.pause();
});
window.addEventListener("click", (e) => {
  if (e.target === modal) {
    modal.style.display = "none";
    modalVideo.pause();
  }
});

// Music Button toggle
musicBtn.addEventListener("click", () => {
  if (music.paused) {
    fadeInMusic(music);
  } else {
    music.pause();
  }
});
