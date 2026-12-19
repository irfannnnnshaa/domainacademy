"use strict";

/* ==========================================
   DOMAIN DIGITAL ACADEMY
   PUBLIC WEBSITE APPLICATION
========================================== */

const CONFIG = {
    academyName: "Domain Digital Academy",
    directorName: "Thanveer",
    address: "2nd Floor, DHS Enclave, Near Axis Bank, Virajpet, Kodagu, Karnataka, India",
    mediaBucket: "academy-media",
    certificateFunction: "verify-certificate",
    certificateExpiry: 60,
    countryCode: "91"
};


/* ==========================================
   APPLICATION STATE
========================================== */

const state = {
    courses: [],
    faculty: [],
    gallery: [],
    testimonials: [],
    settings: {},
    selectedCourse: null,
    admissionOpen: false,
    coursesLoaded: false,
    certificateTimer: null,
    certificateObjectUrl: null,
    certificateSession: 0,
    pdfDocument: null,
    initialized: false
};


/* ==========================================
   FACULTY FALLBACK DATA
========================================== */

const defaultFaculty = [
    {
        full_name: "Irfan Shaa",
        subject: "Digital Marketing",
        designation: "Faculty",
        photo_url: "assets/staff/irfan.jpg"
    },
    {
        full_name: "Thasleema",
        subject: "Graphic Design",
        designation: "Faculty",
        photo_url: "assets/staff/thasleema.jpg"
    },
    {
        full_name: "Noufal",
        subject: "Data Analytics",
        designation: "Faculty",
        photo_url: "assets/staff/noufal.jpg"
    },
    {
        full_name: "Neethu Kishan",
        subject: "Accounting",
        designation: "Faculty",
        photo_url: "assets/staff/neethu.jpg"
    },
    {
        full_name: "Swaliha",
        subject: "Accounting",
        designation: "Faculty",
        photo_url: "assets/staff/swaliha.jpg"
    }
];


/* ==========================================
   DOM HELPERS
========================================== */

const $ = selector => document.querySelector(selector);

const $$ = selector => document.querySelectorAll(selector);

function createElement(tag, className = "", text = "") {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    element.textContent = String(text ?? "");

    return element;
}

function setText(selector, value) {
    const element = $(selector);

    if (element) {
        element.textContent = value ?? "";
    }
}

function clearElement(element) {
    if (element) {
        element.replaceChildren();
    }
}

function setStatus(selector, message, type = "info") {
    const element = $(selector);

    if (!element) return;

    element.textContent = message;

    element.classList.remove("success", "error", "info");

    element.classList.add(type);
}

function getDatabase() {
    if (typeof db === "undefined" || !db) {
        throw new Error("Supabase configuration is unavailable.");
    }

    return db;
}


/* ==========================================
   GENERAL UTILITIES
========================================== */

function normalizeText(value) {
    return String(value ?? "").trim();
}

function normalizePhone(value) {
    let phone = String(value ?? "").replace(/\D/g, "");

    if (phone.length === 11 && phone.startsWith("0")) {
        phone = phone.slice(1);
    }

    if (phone.length === 10) {
        phone = CONFIG.countryCode + phone;
    }

    return phone;
}

function isValidPhone(value) {
    return /^[1-9]\d{9,14}$/.test(normalizePhone(value));
}

function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function formatDate(value) {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kolkata"
    }).format(date);
}

function formatDuration(value) {
    if (!value) return "Contact academy";

    if (
        typeof value === "number" ||
        /^\d+$/.test(String(value))
    ) {
        const number = Number(value);

        return `${number} ${number === 1 ? "Month" : "Months"}`;
    }

    return String(value);
}

function toArray(value) {
    if (Array.isArray(value)) {
        return value
            .map(item => String(item).trim())
            .filter(Boolean);
    }

    if (typeof value === "string") {
        try {
            const parsed = JSON.parse(value);

            if (Array.isArray(parsed)) {
                return parsed
                    .map(item => String(item).trim())
                    .filter(Boolean);
            }
        } catch {
            // Plain text is also supported.
        }

        return value
            .split(/\r?\n|;/)
            .map(item => item.trim())
            .filter(Boolean);
    }

    return [];
}

function getInitials(name) {
    return String(name || "DA")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word.charAt(0).toUpperCase())
        .join("");
}

function safeURL(value) {
    if (!value) return "";

    try {
        const url = new URL(value, window.location.href);

        if (!["https:", "http:"].includes(url.protocol)) {
            return "";
        }

        return url.href;
    } catch {
        return "";
    }
}

function mediaURL(value) {
    if (!value) return "";

    const path = String(value).trim();

    if (/^https?:\/\//i.test(path)) {
        return safeURL(path);
    }

    if (path.startsWith("assets/")) {
        return safeURL(path);
    }

    try {
        const cleanPath = path.replace(/^academy-media\//, "");

        const { data } = getDatabase()
            .storage
            .from(CONFIG.mediaBucket)
            .getPublicUrl(cleanPath);

        return safeURL(data?.publicUrl);
    } catch {
        return "";
    }
}


/* ==========================================
   LOADING AND EMPTY STATES
========================================== */

function setLoading(container, message = "Loading...") {
    if (!container) return;

    clearElement(container);

    const wrapper = createElement("div", "loading");

    const spinner = createElement("span", "spinner");

    spinner.setAttribute("aria-hidden", "true");

    const text = createElement("p", "", message);

    wrapper.append(spinner, text);

    container.append(wrapper);
}

function setEmpty(container, message) {
    if (!container) return;

    clearElement(container);

    container.append(
        createElement("div", "empty-state", message)
    );
}

function setError(container, message) {
    if (!container) return;

    clearElement(container);

    container.append(
        createElement("div", "error-state", message)
    );
}

function setButtonLoading(button, loading, label) {
    if (!button) return;

    if (loading) {
        button.dataset.originalText = button.textContent;
        button.disabled = true;
        button.textContent = label || "Please wait...";
    } else {
        button.disabled = false;

        button.textContent =
            button.dataset.originalText || "Submit";

        delete button.dataset.originalText;
    }
}


/* ==========================================
   MOBILE NAVIGATION
========================================== */

function initializeNavigation() {
    const toggle = $("#menuToggle");
    const menu = $("#navMenu");

    if (!toggle || !menu) return;

    function closeMenu() {
        menu.classList.remove("open");
        toggle.textContent = "☰";
        toggle.setAttribute("aria-expanded", "false");
    }

    toggle.addEventListener("click", () => {
        const isOpen = menu.classList.toggle("open");

        toggle.textContent = isOpen ? "×" : "☰";

        toggle.setAttribute(
            "aria-expanded",
            String(isOpen)
        );
    });

    menu.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", closeMenu);
    });

    document.addEventListener("click", event => {
        if (
            !menu.contains(event.target) &&
            !toggle.contains(event.target)
        ) {
            closeMenu();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeMenu();
        }
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 1050) {
            closeMenu();
        }
    });
}


/* ==========================================
   FOOTER YEAR
========================================== */

function initializeYear() {
    setText("#year", new Date().getFullYear());
}


/* ==========================================
   BACK TO TOP
========================================== */

function initializeBackToTop() {
    const button = $("#backToTop");

    if (!button) return;

    function updateVisibility() {
        button.hidden = window.scrollY < 500;
    }

    window.addEventListener(
        "scroll",
        updateVisibility,
        { passive: true }
    );

    button.addEventListener("click", () => {
        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    });

    updateVisibility();
}


/* ==========================================
   MODAL MANAGEMENT
========================================== */

function openModal(id) {
    const modal = document.getElementById(id);

    if (!modal) return;

    if (!modal.open) {
        modal.showModal();
    }

    document.body.classList.add("modal-open");
}

function closeModal(id) {
    const modal = document.getElementById(id);

    if (!modal) return;

    if (modal.open) {
        modal.close();
    }

    if (!document.querySelector("dialog[open]")) {
        document.body.classList.remove("modal-open");
    }
}

function initializeModals() {
    $$("[data-close]").forEach(button => {
        button.addEventListener("click", () => {
            closeModal(button.dataset.close);
        });
    });

    $$("dialog").forEach(modal => {
        modal.addEventListener("click", event => {
            if (event.target !== modal) return;

            const rect = modal.getBoundingClientRect();

            const outside =
                event.clientX < rect.left ||
                event.clientX > rect.right ||
                event.clientY < rect.top ||
                event.clientY > rect.bottom;

            if (outside) {
                closeModal(modal.id);
            }
        });

        modal.addEventListener("close", () => {
            if (!document.querySelector("dialog[open]")) {
                document.body.classList.remove("modal-open");
            }

            if (modal.id === "certificateModal") {
                clearCertificatePreview();
            }

            if (modal.id === "galleryModal") {
                $("#galleryPreview")?.removeAttribute("src");
            }
        });
    });
}


/* ==========================================
   ACADEMY SETTINGS
========================================== */

async function loadAcademySettings() {
    try {
        const { data, error } = await getDatabase()
            .from("academy_settings")
            .select(`
                academy_name,
                director_name,
                address,
                phone,
                whatsapp_number,
                email,
                map_url,
                instagram_url,
                facebook_url,
                youtube_url,
                admission_open,
                logo_url,
                director_photo_url
            `)
            .limit(1)
            .maybeSingle();

        if (error) throw error;

        state.settings = data || {};

    } catch (error) {
        console.error("Academy settings:", error);

        state.settings = {};
    }

    applyAcademySettings();
}

function applyAcademySettings() {
    const settings = state.settings;

    const academyName =
        settings.academy_name || CONFIG.academyName;

    const directorName =
        settings.director_name || CONFIG.directorName;

    const address =
        settings.address || CONFIG.address;

    document.title = `${academyName} | Virajpet`;

    setText("#directorName", directorName);

    setText(
        ".director-name p",
        `Director, ${academyName}`
    );

    if (settings.logo_url) {
        const logo = mediaURL(settings.logo_url);

        if (logo) {
            $$(".brand img, .footer-logo").forEach(image => {
                image.src = logo;
                image.alt = academyName;
            });

            const favicon = $('link[rel="icon"]');

            if (favicon) {
                favicon.href = logo;
            }
        }
    }

    if (settings.director_photo_url) {
        const photo = mediaURL(settings.director_photo_url);

        const image = $("#directorPhoto");

        if (image && photo) {
            image.src = photo;
            image.alt = directorName;
        }
    }

    updateAddress(address, academyName, directorName);

    updateContactDetails(settings);

    updateMap(address, settings.map_url);

    updateWhatsApp(settings);

    updateSocialLinks(settings);

    state.admissionOpen =
        settings.admission_open === true;

    updateAdmissionAvailability();
}


/* ==========================================
   ADDRESS INFORMATION
========================================== */

function updateAddress(address, academyName, directorName) {
    const location = $(".location-details");

    if (location) {
        const headings = location.querySelectorAll("h3");

        const paragraphs = location.querySelectorAll("p");

        if (headings[0]) {
            headings[0].textContent = academyName;
        }

        if (paragraphs[0]) {
            paragraphs[0].textContent = address;
        }

        for (let i = 1; i < 4; i++) {
            if (paragraphs[i]) {
                paragraphs[i].hidden = true;
            }
        }

        if (paragraphs[4]) {
            paragraphs[4].textContent = directorName;
        }
    }

    const addressCard = $(".contact-grid .feature-card");

    if (addressCard) {
        const paragraphs = addressCard.querySelectorAll("p");

        if (paragraphs[0]) {
            paragraphs[0].textContent = academyName;
        }

        if (paragraphs[1]) {
            paragraphs[1].textContent = address;
        }

        for (let i = 2; i < paragraphs.length; i++) {
            paragraphs[i].hidden = true;
        }
    }

    setText(
        ".contact-grid .feature-card:nth-child(2) p",
        `Contact Person: ${directorName}`
    );

    const footer = $(".footer-grid > div:last-child");

    if (footer) {
        const paragraphs = footer.querySelectorAll("p");

        if (paragraphs[0]) {
            paragraphs[0].textContent = academyName;
        }

        if (paragraphs[1]) {
            paragraphs[1].textContent = address;
        }

        for (let i = 2; i < paragraphs.length; i++) {
            paragraphs[i].hidden = true;
        }
    }
}


/* ==========================================
   CONTACT INFORMATION
========================================== */

function updateContactDetails(settings) {
    const container = $("#contactPhone");

    if (!container) return;

    clearElement(container);

    if (settings.phone && isValidPhone(settings.phone)) {
        const phone = normalizePhone(settings.phone);

        const link = createElement(
            "a",
            "",
            settings.phone
        );

        link.href = `tel:+${phone}`;

        container.append(link);
    } else {
        container.textContent =
            "Contact number coming soon.";
    }

    if (settings.email && isValidEmail(settings.email)) {
        const email = createElement(
            "a",
            "",
            settings.email
        );

        email.href = `mailto:${settings.email}`;

        container.append(
            document.createElement("br"),
            email
        );
    }
}


/* ==========================================
   GOOGLE MAPS
========================================== */

function updateMap(address, customMapURL) {
    const query = encodeURIComponent(address);

    const mapURL =
        safeURL(customMapURL) ||
        `https://www.google.com/maps/search/?api=1&query=${query}`;

    const directions = $("#directionsLink");

    const mapsLink = $("#googleMapsLink");

    const iframe = $("#academyMap");

    if (directions) {
        directions.href =
            `https://www.google.com/maps/dir/?api=1&destination=${query}`;
    }

    if (mapsLink) {
        mapsLink.href = mapURL;
    }

    if (iframe) {
        iframe.src =
            `https://maps.google.com/maps?q=${query}&z=17&output=embed`;
    }
}


/* ==========================================
   WHATSAPP INTEGRATION
========================================== */

function updateWhatsApp(settings) {
    const phone = normalizePhone(
        settings.whatsapp_number ||
        settings.phone ||
        ""
    );

    const buttons = [
        $("#whatsappButton"),
        $("#floatingWhatsApp")
    ].filter(Boolean);

    if (!/^[1-9]\d{9,14}$/.test(phone)) {
        buttons.forEach(button => {
            button.hidden = true;
        });

        return;
    }

    const message = encodeURIComponent(
        "Hello Domain Digital Academy! I would like to know more about your courses and admission details."
    );

    const url = `https://wa.me/${phone}?text=${message}`;

    buttons.forEach(button => {
        button.href = url;
        button.hidden = false;
    });
}


/* ==========================================
   SOCIAL MEDIA LINKS
========================================== */

function updateSocialLinks(settings) {
    const container = $("#socialLinks");

    if (!container) return;

    clearElement(container);

    const accounts = [
        {
            name: "Instagram",
            url: settings.instagram_url
        },
        {
            name: "Facebook",
            url: settings.facebook_url
        },
        {
            name: "YouTube",
            url: settings.youtube_url
        }
    ];

    accounts.forEach(account => {
        const url = safeURL(account.url);

        if (!url) return;

        const link = createElement(
            "a",
            "",
            account.name
        );

        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        container.append(link);
    });
}


/* ==========================================
   LOAD COURSES
========================================== */

async function loadCourses() {
    const container = $("#courseGrid");

    setLoading(container, "Loading academy courses...");

    try {
        const { data, error } = await getDatabase()
            .from("courses")
            .select(`
                id,
                course_name,
                duration,
                description,
                syllabus,
                careers,
                is_active
            `)
            .eq("is_active", true)
            .order("course_name", { ascending: true });

        if (error) throw error;

        state.courses = data || [];

        state.coursesLoaded = true;

        renderCourses(state.courses);

        populateCourseSelect();

        setText(
            "#courseCount",
            String(state.courses.length).padStart(2, "0")
        );

    } catch (error) {
        console.error("Course loading:", error);

        state.courses = [];

        state.coursesLoaded = false;

        setText("#courseCount", "—");

        setError(
            container,
            "Unable to load courses. Please refresh the website."
        );

        populateCourseSelect();
    }

    updateAdmissionAvailability();
}


/* ==========================================
   RENDER COURSES
========================================== */

function renderCourses(courses) {
    const container = $("#courseGrid");

    if (!container) return;

    clearElement(container);

    if (!courses.length) {
        setEmpty(container, "No courses found.");

        return;
    }

    courses.forEach((course, index) => {
        const card = createElement(
            "article",
            "course-card"
        );

        const number = createElement(
            "span",
            "course-number",
            String(index + 1).padStart(2, "0")
        );

        const duration = createElement(
            "span",
            "course-duration",
            formatDuration(course.duration)
        );

        const title = createElement(
            "h3",
            "",
            course.course_name
        );

        const description =
            course.description ||
            "Contact our academy for more course information.";

        const shortDescription =
            description.length > 180
                ? description.slice(0, 180) + "..."
                : description;

        const paragraph = createElement(
            "p",
            "",
            shortDescription
        );

        const button = createElement(
            "button",
            "course-link",
            "View Course Details →"
        );

        button.type = "button";

        button.addEventListener("click", () => {
            showCourseDetails(course.id);
        });

        card.append(
            number,
            duration,
            title,
            paragraph,
            button
        );

        container.append(card);
    });
}


/* ==========================================
   COURSE SEARCH
========================================== */

function initializeCourseSearch() {
    const input = $("#courseSearch");

    if (!input) return;

    input.addEventListener("input", () => {
        if (!state.coursesLoaded) return;

        const query = input.value.trim().toLowerCase();

        const filtered = state.courses.filter(course => {
            const content = [
                course.course_name,
                course.description,
                course.duration,
                ...toArray(course.syllabus),
                ...toArray(course.careers)
            ]
                .join(" ")
                .toLowerCase();

            return content.includes(query);
        });

        renderCourses(filtered);
    });
}


/* ==========================================
   COURSE DETAILS MODAL
========================================== */

function renderList(selector, items, fallback) {
    const container = $(selector);

    if (!container) return;

    clearElement(container);

    const values = toArray(items);

    if (!values.length) {
        container.append(
            createElement("li", "", fallback)
        );

        return;
    }

    values.forEach(item => {
        container.append(
            createElement("li", "", item)
        );
    });
}

function showCourseDetails(courseId) {
    const course = state.courses.find(
        item => String(item.id) === String(courseId)
    );

    if (!course) return;

    state.selectedCourse = course;

    setText("#modalTitle", course.course_name);

    setText(
        "#modalDuration",
        formatDuration(course.duration)
    );

    setText(
        "#modalDescription",
        course.description ||
        "Contact our academy for complete course information."
    );

    renderList(
        "#modalSyllabus",
        course.syllabus,
        "Contact the academy for the complete syllabus."
    );

    renderList(
        "#modalCareers",
        course.careers,
        "Contact the academy for career guidance."
    );

    openModal("courseModal");
}

function initializeCourseEnquiry() {
    const button = $("#enquireButton");

    if (!button) return;

    button.addEventListener("click", () => {
        const select = $("#selectedCourse");

        if (select && state.selectedCourse) {
            select.value = String(state.selectedCourse.id);
        }

        closeModal("courseModal");

        $("#admission")?.scrollIntoView({
            behavior: "smooth"
        });

        $("#studentName")?.focus({
            preventScroll: true
        });
    });
}


/* ==========================================
   LOAD FACULTY
========================================== */

async function loadFaculty() {
    const container = $("#facultyGrid");

    setLoading(container, "Loading faculty profiles...");

    try {
        const { data, error } = await getDatabase()
            .from("faculty")
            .select(`
                id,
                full_name,
                subject,
                designation,
                photo_url,
                display_order,
                is_active
            `)
            .eq("is_active", true)
            .order("display_order", { ascending: true });

        if (error) throw error;

        state.faculty = (data || []).map(member => ({
            ...member,

            full_name:
                normalizeText(member.full_name)
                    .toLowerCase() === "neethu krishna"
                    ? "Neethu Kishan"
                    : member.full_name
        }));

    } catch (error) {
        console.error("Faculty loading:", error);

        state.faculty = [...defaultFaculty];
    }

    renderFaculty();

    setText(
        "#facultyCount",
        String(state.faculty.length).padStart(2, "0")
    );
}


/* ==========================================
   RENDER FACULTY
========================================== */

function renderFaculty() {
    const container = $("#facultyGrid");

    if (!container) return;

    clearElement(container);

    if (!state.faculty.length) {
        setEmpty(container, "Faculty profiles coming soon.");

        return;
    }

    state.faculty.forEach(member => {
        const card = createElement(
            "article",
            "faculty-card"
        );

        const photoBox = createElement(
            "div",
            "faculty-photo"
        );

        const name =
            normalizeText(member.full_name)
                .toLowerCase() === "neethu krishna"
                ? "Neethu Kishan"
                : member.full_name || "Faculty Member";

        const localMember = defaultFaculty.find(
            item =>
                item.full_name.toLowerCase() ===
                name.toLowerCase()
        );

        const photo =
            mediaURL(member.photo_url) ||
            mediaURL(localMember?.photo_url);

        function showPlaceholder() {
            photoBox.replaceChildren(
                createElement(
                    "div",
                    "photo-placeholder",
                    getInitials(name)
                )
            );
        }

        if (photo) {
            const image = document.createElement("img");

            image.src = photo;

            image.alt = name;

            image.loading = "lazy";

            image.addEventListener(
                "error",
                showPlaceholder,
                { once: true }
            );

            photoBox.append(image);

        } else {
            showPlaceholder();
        }

        const info = createElement(
            "div",
            "faculty-info"
        );

        const title = createElement(
            "h3",
            "",
            name
        );

        const subject = createElement(
            "p",
            "",
            member.subject || "Faculty"
        );

        const designation = createElement(
            "span",
            "faculty-designation",
            member.designation || "Faculty"
        );

        info.append(title, subject, designation);

        card.append(photoBox, info);

        container.append(card);
    });
}


/* ==========================================
   LOAD GALLERY
========================================== */

async function loadGallery() {
    const container = $("#galleryGrid");

    setLoading(container, "Loading academy gallery...");

    try {
        const { data, error } = await getDatabase()
            .from("gallery")
            .select(`
                id,
                title,
                description,
                image_path,
                display_order,
                is_active
            `)
            .eq("is_active", true)
            .order("display_order", { ascending: true });

        if (error) throw error;

        state.gallery = data || [];

        renderGallery();

    } catch (error) {
        console.error("Gallery loading:", error);

        setError(
            container,
            "Unable to load the gallery at the moment."
        );
    }
}


/* ==========================================
   RENDER GALLERY
========================================== */

function renderGallery() {
    const container = $("#galleryGrid");

    if (!container) return;

    clearElement(container);

    if (!state.gallery.length) {
        setEmpty(
            container,
            "Academy gallery photographs coming soon."
        );

        return;
    }

    state.gallery.forEach(item => {
        const imageURL = mediaURL(item.image_path);

        if (!imageURL) return;

        const card = createElement(
            "article",
            "gallery-card"
        );

        card.tabIndex = 0;

        card.setAttribute("role", "button");

        card.setAttribute(
            "aria-label",
            `View ${item.title || "gallery photograph"}`
        );

        const image = document.createElement("img");

        image.src = imageURL;

        image.alt = item.title || "Academy photograph";

        image.loading = "lazy";

        image.addEventListener("error", () => {
            card.remove();

            if (!container.children.length) {
                setEmpty(
                    container,
                    "Gallery photographs are unavailable."
                );
            }
        }, { once: true });

        const info = createElement(
            "div",
            "gallery-info"
        );

        const title = createElement(
            "h3",
            "",
            item.title || "Academy Gallery"
        );

        info.append(title);

        if (item.description) {
            info.append(
                createElement(
                    "p",
                    "",
                    item.description
                )
            );
        }

        card.append(image, info);

        function showImage() {
            const preview = $("#galleryPreview");

            if (!preview) return;

            preview.src = imageURL;

            preview.alt =
                item.title || "Academy photograph";

            openModal("galleryModal");
        }

        card.addEventListener("click", showImage);

        card.addEventListener("keydown", event => {
            if (
                event.key === "Enter" ||
                event.key === " "
            ) {
                event.preventDefault();

                showImage();
            }
        });

        container.append(card);
    });

    if (!container.children.length) {
        setEmpty(container, "Gallery photographs coming soon.");
    }
}


/* ==========================================
   LOAD TESTIMONIALS
========================================== */

async function loadTestimonials() {
    const container = $("#testimonialGrid");

    setLoading(container, "Loading student reviews...");

    try {
        const { data, error } = await getDatabase()
            .from("testimonials")
            .select(`
                id,
                student_name,
                course_name,
                review,
                rating,
                is_published
            `)
            .eq("is_published", true);

        if (error) throw error;

        state.testimonials = data || [];

        renderTestimonials();

    } catch (error) {
        console.error("Testimonials loading:", error);

        setError(
            container,
            "Student reviews are currently unavailable."
        );
    }
}


/* ==========================================
   RENDER TESTIMONIALS
========================================== */

function renderTestimonials() {
    const container = $("#testimonialGrid");

    if (!container) return;

    clearElement(container);

    if (!state.testimonials.length) {
        setEmpty(
            container,
            "Student testimonials coming soon."
        );

        return;
    }

    state.testimonials.forEach(item => {
        const card = createElement(
            "article",
            "testimonial-card"
        );

        const rating = Math.max(
            0,
            Math.min(
                5,
                Math.round(Number(item.rating) || 0)
            )
        );

        const stars = createElement(
            "div",
            "stars",
            "★".repeat(rating) +
            "☆".repeat(5 - rating)
        );

        stars.setAttribute(
            "aria-label",
            `${rating} out of 5 stars`
        );

        const review = createElement(
            "blockquote",
            "",
            `“${item.review || ""}”`
        );

        const name = createElement(
            "h3",
            "",
            item.student_name || "Academy Student"
        );

        const course = createElement(
            "span",
            "testimonial-course",
            item.course_name || ""
        );

        card.append(stars, review, name, course);

        container.append(card);
    });
}


/* ==========================================
   ADMISSION COURSE SELECT
========================================== */

function populateCourseSelect() {
    const select = $("#selectedCourse");

    if (!select) return;

    const previousValue = select.value;

    clearElement(select);

    const placeholder = document.createElement("option");

    placeholder.value = "";

    placeholder.textContent = "Select a course";

    select.append(placeholder);

    state.courses.forEach(course => {
        const option = document.createElement("option");

        option.value = String(course.id);

        option.textContent = course.course_name;

        select.append(option);
    });

    if (
        state.courses.some(
            course => String(course.id) === previousValue
        )
    ) {
        select.value = previousValue;
    }
}


/* ==========================================
   ADMISSION AVAILABILITY
========================================== */

function updateAdmissionAvailability() {
    const form = $("#admissionForm");

    if (!form) return;

    const button = form.querySelector(
        'button[type="submit"]'
    );

    const available =
        state.admissionOpen &&
        state.coursesLoaded &&
        state.courses.length > 0;

    if (button) {
        button.disabled = !available;
    }

    if (!state.admissionOpen) {
        setStatus(
            "#admissionStatus",
            "Online admissions are currently unavailable. Please contact the academy.",
            "info"
        );

    } else if (
        !state.coursesLoaded ||
        !state.courses.length
    ) {
        setStatus(
            "#admissionStatus",
            "Course selection is currently unavailable.",
            "info"
        );

    } else {
        setText("#admissionStatus", "");
    }
}


/* ==========================================
   ADMISSION FORM SUBMISSION
========================================== */

function initializeAdmissionForm() {
    const form = $("#admissionForm");

    if (!form) return;

    let submitting = false;

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (submitting) return;

        if (!state.admissionOpen) {
            setStatus(
                "#admissionStatus",
                "Online admissions are currently unavailable.",
                "error"
            );

            return;
        }

        const fullName = normalizeText(
            $("#studentName")?.value
        );

        const phone = normalizePhone(
            $("#studentPhone")?.value
        );

        const email = normalizeText(
            $("#studentEmail")?.value
        );

        const courseId = $("#selectedCourse")?.value;

        const message = normalizeText(
            $("#studentMessage")?.value
        );

        if (
            fullName.length < 2 ||
            fullName.length > 100
        ) {
            setStatus(
                "#admissionStatus",
                "Please enter a valid full name.",
                "error"
            );

            return;
        }

        if (!isValidPhone(phone)) {
            setStatus(
                "#admissionStatus",
                "Please enter a valid phone number.",
                "error"
            );

            return;
        }

        if (email && !isValidEmail(email)) {
            setStatus(
                "#admissionStatus",
                "Please enter a valid email address.",
                "error"
            );

            return;
        }

        const course = state.courses.find(
            item => String(item.id) === String(courseId)
        );

        if (!course) {
            setStatus(
                "#admissionStatus",
                "Please select an available course.",
                "error"
            );

            return;
        }

        if (
            email.length > 150 ||
            message.length > 1000
        ) {
            setStatus(
                "#admissionStatus",
                "Please shorten your email or message.",
                "error"
            );

            return;
        }

        const button = form.querySelector(
            'button[type="submit"]'
        );

        submitting = true;

        setButtonLoading(
            button,
            true,
            "Submitting enquiry..."
        );

        setStatus(
            "#admissionStatus",
            "Submitting your admission enquiry...",
            "info"
        );

        try {
            const { error } = await getDatabase()
                .from("admission_enquiries")
                .insert({
                    full_name: fullName,
                    phone: `+${phone}`,
                    email: email || null,
                    course_id: course.id,
                    message: message || null
                });

            if (error) throw error;

            form.reset();

            setStatus(
                "#admissionStatus",
                "Your enquiry has been submitted successfully. Our academy team will contact you soon.",
                "success"
            );

        } catch (error) {
            console.error("Admission submission:", error);

            setStatus(
                "#admissionStatus",
                "Unable to submit your enquiry. Please try again or contact the academy.",
                "error"
            );

        } finally {
            submitting = false;

            setButtonLoading(button, false);

            if (button) {
                button.disabled =
                    !state.admissionOpen ||
                    !state.coursesLoaded ||
                    !state.courses.length;
            }
        }
    });
}


/* ==========================================
   CERTIFICATE VERIFICATION
========================================== */

function initializeCertificateForm() {
    const form = $("#certificateForm");

    const input = $("#studentId");

    if (!form || !input) return;

    let verifying = false;

    input.addEventListener("input", () => {
        input.value = input.value.toUpperCase();
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (verifying) return;

        const studentId = normalizeText(
            input.value
        ).toUpperCase();

        if (!/^[A-Z0-9_-]{3,64}$/.test(studentId)) {
            setStatus(
                "#certificateMessage",
                "Please enter a valid Student ID.",
                "error"
            );

            return;
        }

        const button = form.querySelector(
            'button[type="submit"]'
        );

        verifying = true;

        setButtonLoading(
            button,
            true,
            "Verifying..."
        );

        setStatus(
            "#certificateMessage",
            "Searching for your certificate...",
            "info"
        );

        try {
            const { data, error } = await getDatabase()
                .functions
                .invoke(
                    CONFIG.certificateFunction,
                    {
                        body: {
                            student_id: studentId
                        }
                    }
                );

            if (error) {
                let message =
                    "Certificate verification is currently unavailable.";

                const status = error.context?.status;

                if (status === 404) {
                    message =
                        "No published certificate was found for this Student ID.";
                }

                if (status === 429) {
                    message =
                        "Too many verification attempts. Please try again later.";
                }

                throw new Error(message);
            }

            if (!data?.success || !data?.certificate) {
                throw new Error(
                    "No published certificate was found for this Student ID."
                );
            }

            setStatus(
                "#certificateMessage",
                "Certificate verified successfully.",
                "success"
            );

            await showCertificate(data.certificate);

        } catch (error) {
            console.error("Certificate verification:", error);

            setStatus(
                "#certificateMessage",
                error.message ||
                "Unable to verify certificate.",
                "error"
            );

        } finally {
            verifying = false;

            setButtonLoading(button, false);
        }
    });
}


/* ==========================================
   CERTIFICATE URL VALIDATION
========================================== */

function validateCertificateURL(value) {
    try {
        const url = new URL(value);

        if (url.protocol !== "https:") {
            return "";
        }

        if (typeof SUPABASE_URL === "undefined") {
            return "";
        }

        const projectURL = new URL(SUPABASE_URL);

        if (url.origin !== projectURL.origin) {
            return "";
        }

        if (
            !url.pathname.startsWith(
                "/storage/v1/object/sign/certificates/"
            )
        ) {
            return "";
        }

        return url.href;

    } catch {
        return "";
    }
}


/* ==========================================
   SHOW CERTIFICATE
========================================== */

async function showCertificate(certificate) {
    clearCertificatePreview();

    const session = state.certificateSession;

    const viewer = $("#certificateViewer");

    if (!viewer) return;

    const previewURL = validateCertificateURL(
        certificate.preview_url
    );

    if (!previewURL) {
        throw new Error(
            "The certificate preview link is invalid."
        );
    }

    setText(
        "#certificateName",
        certificate.student_name || "Verified Student"
    );

    setText(
        "#certificateDetails",
        [
            `Student ID: ${certificate.student_id || "—"}`,
            `Course: ${certificate.course_name || "—"}`,
            `Certificate Number: ${certificate.certificate_number || "—"}`,
            `Issue Date: ${formatDate(certificate.issue_date)}`
        ].join("\n")
    );

    const timer = createElement(
        "div",
        "certificate-timer"
    );

    const wrapper = createElement(
        "div",
        "certificate-preview-wrapper"
    );

    viewer.append(timer, wrapper);

    setLoading(wrapper, "Preparing secure certificate preview...");

    openModal("certificateModal");

    const expiry = Math.min(
        CONFIG.certificateExpiry,
        Math.max(
            1,
            Number(certificate.expires_in) ||
            CONFIG.certificateExpiry
        )
    );

    startCertificateTimer(timer, expiry, session);

    try {
        const response = await fetch(previewURL, {
            cache: "no-store",
            credentials: "omit",
            referrerPolicy: "no-referrer"
        });

        if (!response.ok) {
            throw new Error("Certificate preview unavailable.");
        }

        const blob = await response.blob();

        if (session !== state.certificateSession) {
            return;
        }

        clearElement(wrapper);

        const contentType = blob.type.toLowerCase();

        const path = new URL(previewURL)
            .pathname
            .toLowerCase();

        if (
            contentType.includes("pdf") ||
            path.endsWith(".pdf")
        ) {
            await renderPDFCertificate(
                blob,
                wrapper,
                session,
                certificate.student_id
            );

        } else if (
            ["image/jpeg", "image/png", "image/webp"]
                .includes(contentType)
        ) {
            renderImageCertificate(
                blob,
                wrapper,
                certificate.student_id
            );

        } else {
            throw new Error(
                "Unsupported certificate file format."
            );
        }

    } catch (error) {
        if (session !== state.certificateSession) {
            return;
        }

        console.error("Certificate preview:", error);

        setError(
            wrapper,
            "Unable to display the certificate. Close this window and try again."
        );
    }
}


/* ==========================================
   PDF CERTIFICATE RENDERING
========================================== */

let pdfLibraryPromise = null;

async function getPDFLibrary() {
    if (!pdfLibraryPromise) {
        pdfLibraryPromise = import(
            "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs"
        ).then(library => {
            library.GlobalWorkerOptions.workerSrc =
                "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";

            return library;

        }).catch(error => {
            pdfLibraryPromise = null;

            throw error;
        });
    }

    return pdfLibraryPromise;
}

async function renderPDFCertificate(
    blob,
    wrapper,
    session,
    studentId
) {
    const pdfjs = await getPDFLibrary();

    if (session !== state.certificateSession) return;

    const buffer = await blob.arrayBuffer();

    if (session !== state.certificateSession) return;

    const task = pdfjs.getDocument({
        data: new Uint8Array(buffer),
        isEvalSupported: false
    });

    const pdf = await task.promise;

    if (session !== state.certificateSession) {
        await pdf.destroy();

        return;
    }

    state.pdfDocument = pdf;

    for (
        let pageNumber = 1;
        pageNumber <= pdf.numPages;
        pageNumber++
    ) {
        if (session !== state.certificateSession) {
            return;
        }

        const page = await pdf.getPage(pageNumber);

        if (session !== state.certificateSession) {
            return;
        }

        const original = page.getViewport({
            scale: 1
        });

        const scale = Math.min(
            2,
            1600 / Math.max(
                original.width,
                original.height
            )
        );

        const viewport = page.getViewport({
            scale
        });

        const canvas = document.createElement("canvas");

        canvas.width = Math.ceil(viewport.width);

        canvas.height = Math.ceil(viewport.height);

        canvas.setAttribute(
            "aria-label",
            `Certificate page ${pageNumber}`
        );

        const context = canvas.getContext("2d");

        if (!context) {
            throw new Error("Canvas rendering unavailable.");
        }

        await page.render({
            canvasContext: context,
            viewport
        }).promise;

        if (session !== state.certificateSession) {
            canvas.width = 0;

            canvas.height = 0;

            return;
        }

        drawWatermark(context, canvas, studentId);

        wrapper.append(canvas);

        page.cleanup();
    }
}


/* ==========================================
   IMAGE CERTIFICATE RENDERING
========================================== */

function renderImageCertificate(blob, wrapper, studentId) {
    const session = state.certificateSession;

    const objectURL = URL.createObjectURL(blob);

    state.certificateObjectUrl = objectURL;

    const image = new Image();

    image.onload = () => {
        if (session !== state.certificateSession) return;

        const canvas = document.createElement("canvas");

        const scale = Math.min(
            1,
            2000 / Math.max(
                image.naturalWidth,
                image.naturalHeight
            )
        );

        canvas.width = Math.max(
            1,
            Math.round(image.naturalWidth * scale)
        );

        canvas.height = Math.max(
            1,
            Math.round(image.naturalHeight * scale)
        );

        const context = canvas.getContext("2d");

        if (!context) {
            setError(wrapper, "Unable to render certificate.");

            return;
        }

        context.drawImage(
            image,
            0,
            0,
            canvas.width,
            canvas.height
        );

        drawWatermark(context, canvas, studentId);

        canvas.setAttribute(
            "aria-label",
            "Verified certificate preview"
        );

        wrapper.append(canvas);

        URL.revokeObjectURL(objectURL);

        state.certificateObjectUrl = null;
    };

    image.onerror = () => {
        if (session === state.certificateSession) {
            setError(
                wrapper,
                "Unable to display certificate image."
            );

            URL.revokeObjectURL(objectURL);

            state.certificateObjectUrl = null;
        }
    };

    image.src = objectURL;
}


/* ==========================================
   CERTIFICATE WATERMARK
========================================== */

function drawWatermark(context, canvas, studentId) {
    context.save();

    context.translate(
        canvas.width / 2,
        canvas.height / 2
    );

    context.rotate(-Math.PI / 6);

    context.fillStyle = "rgba(120, 85, 20, 0.23)";

    const fontSize = Math.max(
        14,
        Math.round(canvas.width * 0.025)
    );

    context.font = `bold ${fontSize}px Arial`;

    context.textAlign = "center";

    context.textBaseline = "middle";

    context.fillText(
        "DOMAIN DIGITAL ACADEMY",
        0,
        -fontSize,
        canvas.width * 0.9
    );

    context.fillText(
        `VERIFICATION ONLY · ${studentId || ""}`,
        0,
        fontSize,
        canvas.width * 0.9
    );

    context.restore();
}


/* ==========================================
   CERTIFICATE EXPIRY TIMER
========================================== */

function startCertificateTimer(element, seconds, session) {
    if (state.certificateTimer) {
        clearInterval(state.certificateTimer);
    }

    const deadline = Date.now() + seconds * 1000;

    function updateTimer() {
        if (session !== state.certificateSession) {
            return;
        }

        const remaining = Math.max(
            0,
            Math.ceil(
                (deadline - Date.now()) / 1000
            )
        );

        element.textContent =
            `Secure preview expires in ${remaining} seconds`;

        if (remaining <= 0) {
            expireCertificate();
        }
    }

    state.certificateTimer = setInterval(
        updateTimer,
        250
    );

    updateTimer();
}

function expireCertificate() {
    clearCertificatePreview();

    const viewer = $("#certificateViewer");

    if (!viewer) return;

    const wrapper = createElement(
        "div",
        "certificate-expired"
    );

    const heading = createElement(
        "h3",
        "",
        "Certificate Preview Expired"
    );

    const message = createElement(
        "p",
        "",
        "Please close this window and verify your Student ID again."
    );

    const button = createElement(
        "button",
        "button primary",
        "Close Preview"
    );

    button.type = "button";

    button.style.marginTop = "20px";

    button.addEventListener("click", () => {
        closeModal("certificateModal");
    });

    wrapper.append(heading, message, button);

    viewer.append(wrapper);
}


/* ==========================================
   CLEAR CERTIFICATE PREVIEW
========================================== */

function clearCertificatePreview() {
    state.certificateSession++;

    if (state.certificateTimer) {
        clearInterval(state.certificateTimer);

        state.certificateTimer = null;
    }

    if (state.certificateObjectUrl) {
        URL.revokeObjectURL(
            state.certificateObjectUrl
        );

        state.certificateObjectUrl = null;
    }

    if (state.pdfDocument) {
        const pdf = state.pdfDocument;

        state.pdfDocument = null;

        Promise.resolve(pdf.destroy()).catch(() => {});
    }

    const viewer = $("#certificateViewer");

    if (viewer) {
        viewer.querySelectorAll("canvas").forEach(canvas => {
            canvas.width = 0;

            canvas.height = 0;
        });

        clearElement(viewer);
    }

    setText("#certificateDetails", "");

    setText("#certificateName", "Certificate Preview");
}


/* ==========================================
   CERTIFICATE PREVIEW DETERRENTS
========================================== */

function initializeCertificateProtection() {
    const modal = $("#certificateModal");

    if (!modal) return;

    modal.addEventListener("contextmenu", event => {
        event.preventDefault();
    });

    modal.addEventListener("dragstart", event => {
        event.preventDefault();
    });

    modal.addEventListener("copy", event => {
        event.preventDefault();
    });

    document.addEventListener("keydown", event => {
        if (!modal.open) return;

        const key = event.key.toLowerCase();

        if (
            (event.ctrlKey || event.metaKey) &&
            ["s", "p", "c"].includes(key)
        ) {
            event.preventDefault();
        }
    });

    document.addEventListener("visibilitychange", () => {
        if (document.hidden && modal.open) {
            closeModal("certificateModal");

            clearCertificatePreview();
        }
    });

    window.addEventListener("beforeprint", () => {
        if (modal.open) {
            closeModal("certificateModal");

            clearCertificatePreview();
        }
    });

    window.addEventListener("pagehide", () => {
        clearCertificatePreview();
    });
}


/* ==========================================
   FAQ MANAGEMENT
========================================== */

function initializeFAQ() {
    const questions = $$(".faq-container details");

    questions.forEach(question => {
        question.addEventListener("toggle", () => {
            if (!question.open) return;

            questions.forEach(other => {
                if (other !== question) {
                    other.open = false;
                }
            });
        });
    });
}


/* ==========================================
   SCROLL ANIMATIONS
========================================== */

function initializeAnimations() {
    if (
        !("IntersectionObserver" in window) ||
        window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches
    ) {
        return;
    }

    const elements = $$(
        ".section-heading, .director-frame, .director-content, .feature-card, .location-layout"
    );

    const observer = new IntersectionObserver(
        entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("visible");

                    entry.target.classList.remove(
                        "reveal-pending"
                    );

                    observer.unobserve(entry.target);
                }
            });
        },
        {
            threshold: 0.08
        }
    );

    elements.forEach(element => {
        element.classList.add(
            "reveal",
            "reveal-pending"
        );

        observer.observe(element);
    });
}


/* ==========================================
   IMAGE FALLBACKS
========================================== */

function initializeImageFallbacks() {
    const director = $("#directorPhoto");

    if (director) {
        director.addEventListener("error", () => {
            director.hidden = true;

            const parent = director.parentElement;

            if (
                parent &&
                !parent.querySelector(".photo-placeholder")
            ) {
                parent.append(
                    createElement(
                        "div",
                        "photo-placeholder",
                        getInitials(
                            state.settings.director_name ||
                            CONFIG.directorName
                        )
                    )
                );
            }
        });

        director.addEventListener("load", () => {
            director.hidden = false;

            director.parentElement
                ?.querySelector(".photo-placeholder")
                ?.remove();
        });
    }

    $$(".brand img, .footer-logo").forEach(image => {
        image.addEventListener("error", () => {
            image.hidden = true;

            const parent = image.parentElement;

            if (
                parent &&
                !parent.querySelector(".logo-fallback")
            ) {
                const fallback = createElement(
                    "span",
                    "logo-fallback",
                    CONFIG.academyName
                );

                fallback.style.fontWeight = "700";

                fallback.style.color = "#c5a059";

                parent.prepend(fallback);
            }
        });

        image.addEventListener("load", () => {
            image.hidden = false;

            image.parentElement
                ?.querySelector(".logo-fallback")
                ?.remove();
        });
    });
}


/* ==========================================
   LOAD PUBLIC WEBSITE
========================================== */

async function loadPublicWebsite() {
    const results = await Promise.allSettled([
        loadAcademySettings(),
        loadCourses(),
        loadFaculty(),
        loadGallery(),
        loadTestimonials()
    ]);

    results.forEach(result => {
        if (result.status === "rejected") {
            console.error(
                "Website loading error:",
                result.reason
            );
        }
    });

    updateAdmissionAvailability();
}


/* ==========================================
   APPLICATION INITIALIZATION
========================================== */

async function initializeApplication() {
    if (state.initialized) return;

    state.initialized = true;

    initializeNavigation();

    initializeYear();

    initializeBackToTop();

    initializeModals();

    initializeCourseSearch();

    initializeCourseEnquiry();

    initializeAdmissionForm();

    initializeCertificateForm();

    initializeCertificateProtection();

    initializeFAQ();

    initializeImageFallbacks();

    initializeAnimations();

    try {
        getDatabase();

        await loadPublicWebsite();

        console.info(
            "Domain Digital Academy website initialized."
        );

    } catch (error) {
        console.error(
            "Website initialization error:",
            error
        );

        state.faculty = [...defaultFaculty];

        renderFaculty();

        setError(
            $("#courseGrid"),
            "Database connection unavailable."
        );

        setError(
            $("#galleryGrid"),
            "Gallery connection unavailable."
        );

        setError(
            $("#testimonialGrid"),
            "Student reviews are currently unavailable."
        );

        setText("#courseCount", "—");

        setText("#facultyCount", defaultFaculty.length);

        applyAcademySettings();

        setStatus(
            "#certificateMessage",
            "Certificate verification is temporarily unavailable.",
            "error"
        );
    }
}


/* ==========================================
   START APPLICATION
========================================== */

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeApplication,
        { once: true }
    );
} else {
    initializeApplication();
}


/* ==========================================
   END OF APPLICATION

   DOMAIN DIGITAL ACADEMY
========================================== */