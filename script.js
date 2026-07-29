/*
==================================================
FILE: script.js

PURPOSE:
Handles all interactivity for the "Her Library" website
across its three pages (index.html, library.html, upload.html).
This one file is shared by every page — each section below
checks whether the elements it needs exist on the current
page before running, so nothing breaks on pages that don't
contain a given feature.

FEATURES:
- Mobile navigation toggle
- Sticky navbar background on scroll + gilded scroll-progress bar
- Smooth scrolling for in-page anchor links
- Scroll-triggered reveal animations (IntersectionObserver)
- Animated statistic counters
- Supabase-backed book data (falls back to built-in sample books if
  Supabase isn't configured yet, so the site never shows a blank page)
- Search, category filtering, and sorting
- Pagination
- Download modal: cosmetic progress animation, then a real download +
  an atomic download-count increment via Supabase
- Upload form validation (required fields, file type/size)
- Upload form submit: uploads cover + PDF to Supabase Storage, then
  inserts the new row into the `books` table
- Tag input (type + Enter/comma to add a tag)
- Drag-and-drop file upload zones
- Live dashboard preview on the Upload page

BACKEND SETUP:
See SETUP.md and schema.sql for the full walkthrough. In short:
1. Run schema.sql in your Supabase project's SQL Editor.
2. Create two Storage buckets: "covers" and "pdfs" (both public).
3. Paste your Project URL and anon public key into SUPABASE_URL /
   SUPABASE_ANON_KEY just below.
4. Add the Supabase JS CDN <script> tag to each HTML page, before
   this file — see SETUP.md for the exact line.
Until steps 1-3 are done, the site keeps working normally using the
built-in sample data — nothing breaks if you load the page first.

CUSTOMIZATION:
- To add/remove the fallback sample books, edit `SAMPLE_BOOKS` below.
- To change how many books show per page, edit `BOOKS_PER_PAGE`.
- To change file-size limits, edit `MAX_COVER_SIZE_MB` / `MAX_PDF_SIZE_MB`.
==================================================
*/

document.addEventListener('DOMContentLoaded', function () {

    /* ================================================================
       0. FOOTER YEAR
       Keeps the copyright year in the footer always current.
    ================================================================ */
    var yearEl = document.getElementById('currentYear');
    if (yearEl) {
        yearEl.textContent = new Date().getFullYear();
    }

    /* ================================================================
       0.5 SUPABASE CLIENT SETUP
       Fill in your own Project URL and anon public key below (see
       SETUP.md for where to find them). Both are safe to leave in
       frontend code — access is controlled by the Row Level Security
       policies in schema.sql, not by hiding this key.

       If these are left as the placeholder values, `supabaseClient`
       stays null and every feature below quietly falls back to demo
       behavior (sample data, simulated upload) instead of throwing
       errors — so the site is safe to open before backend setup.
    ================================================================ */
   var SUPABASE_URL = 'https://fakqvkisjqeuvaqyhoif.supabase.co';       // 🔧 e.g. https://xyzcompany.supabase.co
var SUPABASE_ANON_KEY = 'sb_publishable_onkIbByerpvfPc9fSI34Zw_ubHZNDEb';      // 🔧 the "anon public" key from Project Settings → API
    var supabaseClient = null;
    var isSupabaseConfigured = SUPABASE_URL.indexOf('YOUR_PROJECT_URL') === -1 &&
        SUPABASE_ANON_KEY.indexOf('YOUR_ANON_KEY') === -1;

    if (isSupabaseConfigured && window.supabase) {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    } else if (isSupabaseConfigured && !window.supabase) {
        // The keys were filled in but the CDN <script> tag is missing from the HTML
        console.warn('Her Library: Supabase keys are set, but the Supabase JS library was not found. Add the CDN <script> tag before script.js — see SETUP.md.');
    }

    /* ================================================================
       1. MOBILE NAVIGATION TOGGLE
       Opens/closes the slide-in nav menu on small screens and keeps
       the hamburger's aria-expanded attribute in sync for screen readers.
    ================================================================ */
    var navToggle = document.getElementById('navToggle');
    var navLinks = document.getElementById('navLinks');

    if (navToggle && navLinks) {
        navToggle.addEventListener('click', function () {
            var isOpen = navLinks.classList.toggle('is-open');
            navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });

        // Close the mobile menu whenever a nav link is clicked
        navLinks.querySelectorAll('a').forEach(function (link) {
            link.addEventListener('click', function () {
                navLinks.classList.remove('is-open');
                navToggle.setAttribute('aria-expanded', 'false');
            });
        });
    }

    /* ================================================================
       2. STICKY NAVBAR + GILDED SCROLL-PROGRESS BAR
       Adds a background to the navbar once the page scrolls past the
       hero, and fills the thin gold bar at the very top of the page
       based on how far the visitor has scrolled.
    ================================================================ */
    var navbar = document.getElementById('navbar');
    var scrollProgress = document.getElementById('scrollProgress');

    function handleScroll() {
        if (navbar) {
            if (window.scrollY > 60) {
                navbar.classList.add('is-scrolled');
            } else if (!navbar.classList.contains('solid')) {
                // Pages other than the home page keep a solid navbar always;
                // only the home page navbar becomes transparent again at the top.
                navbar.classList.remove('is-scrolled');
            }
        }

        if (scrollProgress) {
            var scrollTop = window.scrollY;
            var docHeight = document.documentElement.scrollHeight - window.innerHeight;
            var progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
            scrollProgress.style.width = progress + '%';
        }
    }

    window.addEventListener('scroll', handleScroll);
    handleScroll(); // run once on load in case the page opens mid-scroll

    /* ================================================================
       3. SMOOTH SCROLLING FOR ANCHOR LINKS
       Applies to any link pointing at a #section-id on the same page.
    ================================================================ */
    document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
        anchor.addEventListener('click', function (e) {
            var targetId = this.getAttribute('href');
            if (targetId.length > 1) {
                var target = document.querySelector(targetId);
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({ behavior: 'smooth' });
                }
            }
        });
    });

    /* ================================================================
       4. SCROLL-TRIGGERED REVEAL ANIMATIONS
       Any element with the `.reveal` class fades/slides into view the
       first time it enters the viewport, using IntersectionObserver
       for good performance (no scroll-event math needed).
    ================================================================ */
    var revealEls = document.querySelectorAll('.reveal');
    if (revealEls.length && 'IntersectionObserver' in window) {
        var revealObserver = new IntersectionObserver(function (entries, observer) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.15 });

        revealEls.forEach(function (el) { revealObserver.observe(el); });
    } else {
        // Fallback: if IntersectionObserver isn't supported, just show everything
        revealEls.forEach(function (el) { el.classList.add('is-visible'); });
    }

    /* ================================================================
       5. ANIMATED STATISTIC COUNTERS
       Counts each `.stat-number` up from 0 to its `data-target` value
       once the statistics section scrolls into view.
    ================================================================ */
    var statNumbers = document.querySelectorAll('.stat-number');
    if (statNumbers.length && 'IntersectionObserver' in window) {
        var countersAnimated = false;

        var statsObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting && !countersAnimated) {
                    countersAnimated = true;
                    statNumbers.forEach(animateCounter);
                }
            });
        }, { threshold: 0.4 });

        // Observe the parent stats section (if present) so it fires once
        var statsSection = document.querySelector('.stats');
        if (statsSection) statsObserver.observe(statsSection);
    }

    /**
     * Animates a single counter element from 0 up to its data-target
     * value over ~1.6 seconds using requestAnimationFrame for smoothness.
     * @param {HTMLElement} el - element with data-target (and optional data-suffix)
     */
    function animateCounter(el) {
        var target = parseInt(el.getAttribute('data-target'), 10) || 0;
        var suffix = el.getAttribute('data-suffix') || '';
        var duration = 1600;
        var startTime = null;

        function step(timestamp) {
            if (!startTime) startTime = timestamp;
            var progress = Math.min((timestamp - startTime) / duration, 1);
            // ease-out cubic for a natural deceleration
            var eased = 1 - Math.pow(1 - progress, 3);
            var current = Math.floor(eased * target);
            el.textContent = current.toLocaleString() + suffix;

            if (progress < 1) {
                requestAnimationFrame(step);
            } else {
                el.textContent = target.toLocaleString() + suffix;
            }
        }
        requestAnimationFrame(step);
    }


    /* ================================================================
       6. BOOK DATA
       `SAMPLE_BOOKS` is the built-in fallback catalog — it powers the
       Library page immediately on load, and is what you'll still see
       if Supabase isn't configured yet. Once `supabaseClient` exists,
       `loadBooksFromSupabase()` (defined further down) replaces
       `bookData` with real rows fetched from the `books` table.
    ================================================================ */
    var SAMPLE_BOOKS = [
        { id: 1,  title: 'The Art of Learning',         author: 'Josh Waitzkin',       category: 'Self Development', description: 'A journey through the psychology of achieving peak performance.', cover: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=500&q=80', fileSize: '3.2 MB', uploadDate: '2026-06-12', downloads: 4210, featured: true },
        { id: 2,  title: 'Modern Frontend Systems',      author: 'Elena Marsh',          category: 'Technology',       description: 'A practical guide to building scalable, maintainable web interfaces.', cover: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=500&q=80', fileSize: '5.6 MB', uploadDate: '2026-05-02', downloads: 3899, featured: true },
        { id: 3,  title: 'Foundations of Economics',     author: 'Raymond Okafor',       category: 'Business',         description: 'An accessible introduction to markets, trade, and economic thinking.', cover: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=500&q=80', fileSize: '4.1 MB', uploadDate: '2026-04-18', downloads: 2765, featured: true },
        { id: 4,  title: 'Whispers of the Nile',         author: 'Fatima Al-Sayed',      category: 'Fiction',          description: 'A sweeping historical novel set along the banks of ancient Egypt.', cover: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=500&q=80', fileSize: '2.8 MB', uploadDate: '2026-03-27', downloads: 5120, featured: false },
        { id: 5,  title: 'Principles of Chemistry',      author: 'Dr. Hannah Ford',      category: 'Science',          description: 'A clear, image-rich walkthrough of core chemical concepts for students.', cover: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=500&q=80', fileSize: '6.4 MB', uploadDate: '2026-02-14', downloads: 1980, featured: false },
        { id: 6,  title: 'Teaching That Sticks',         author: 'Marcus Bell',          category: 'Education',        description: 'Evidence-based strategies for classrooms that actually retain knowledge.', cover: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?w=500&q=80', fileSize: '3.7 MB', uploadDate: '2026-01-30', downloads: 3320, featured: false },
        { id: 7,  title: 'Empires of the Silk Road',     author: 'Wen Zhao',             category: 'History',          description: 'How trade routes shaped civilizations from Xi\'an to Constantinople.', cover: 'https://images.unsplash.com/photo-1461360370896-922624d12aa1?w=500&q=80', fileSize: '5.0 MB', uploadDate: '2025-12-08', downloads: 2140, featured: false },
        { id: 8,  title: 'The Focused Mind',             author: 'Priya Nair',           category: 'Self Development', description: 'Practical exercises for building deep, sustainable concentration.', cover: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=500&q=80', fileSize: '2.4 MB', uploadDate: '2025-11-22', downloads: 4780, featured: false },
        { id: 9,  title: 'Cloud Architecture Basics',    author: 'Samuel Idris',         category: 'Technology',       description: 'A beginner-friendly map of how modern cloud infrastructure fits together.', cover: 'https://images.unsplash.com/photo-1550439062-609e1531270e?w=500&q=80', fileSize: '4.9 MB', uploadDate: '2025-10-05', downloads: 3105, featured: false },
        { id: 10, title: 'The Founder\'s Ledger',        author: 'Isabella Cruz',        category: 'Business',         description: 'Financial fundamentals every early-stage startup founder should know.', cover: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=500&q=80', fileSize: '3.3 MB', uploadDate: '2025-09-19', downloads: 1876, featured: false },
        { id: 11, title: 'Letters from a Quiet Sea',     author: 'Noah Bergström',       category: 'Fiction',          description: 'A tender coming-of-age story told through a year of handwritten letters.', cover: 'https://images.unsplash.com/photo-1495640388908-05fa85288e61?w=500&q=80', fileSize: '2.1 MB', uploadDate: '2025-08-11', downloads: 2990, featured: false },
        { id: 12, title: 'Physics for Curious Minds',    author: 'Dr. Anika Sharma',     category: 'Science',          description: 'An intuitive tour of motion, energy, and the laws that govern our universe.', cover: 'https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?w=500&q=80', fileSize: '5.8 MB', uploadDate: '2025-07-03', downloads: 3567, featured: false },
        { id: 13, title: 'The Grammar of Habit',         author: 'Owen Whitfield',       category: 'Self Development', description: 'A field guide to designing routines that quietly reshape your life.', cover: 'https://images.unsplash.com/photo-1512045482977-b23414e701a7?w=500&q=80', fileSize: '2.9 MB', uploadDate: '2025-06-27', downloads: 4055, featured: false },
        { id: 14, title: 'Revolutions in Thought',       author: 'Chidi Adeyemi',        category: 'History',          description: 'A survey of the ideas that toppled empires and rewrote nations.', cover: 'https://images.unsplash.com/photo-1524578271613-d550eacf6090?w=500&q=80', fileSize: '4.6 MB', uploadDate: '2025-05-15', downloads: 1654, featured: false }
    ];

    var bookData = SAMPLE_BOOKS.slice();
    var BOOKS_PER_PAGE = 8;
    var currentPage = 1;
    var filteredBooks = bookData.slice();

    // Set by the block below (only on pages with a #bookGrid) so the
    // Upload form's submit handler — further down this file, and
    // possibly on a different page — can refresh the grid after a
    // successful upload without erroring on pages that don't have one.
    var refreshLibraryGrid = null;

    var bookGrid = document.getElementById('bookGrid');

    // Only run the library-page logic if we're actually on library.html
    if (bookGrid) {
        var searchInput = document.getElementById('searchInput');
        var categoryFilter = document.getElementById('categoryFilter');
        var sortFilter = document.getElementById('sortFilter');
        var resultsCount = document.getElementById('resultsCount');
        var activeFilterChips = document.getElementById('activeFilterChips');
        var paginationEl = document.getElementById('pagination');
        var featuredGrid = document.getElementById('featuredGrid');

        /**
         * Renders the "Featured Books" strip using books flagged
         * `featured: true` in bookData. Runs once on page load —
         * featured books are independent of the active filters.
         */
        function renderFeatured() {
            if (!featuredGrid) return;
            var featured = bookData.filter(function (b) { return b.featured; });
            featuredGrid.innerHTML = featured.map(function (book) {
                return '' +
                    '<div class="featured-card">' +
                        '<span class="ribbon">Featured</span>' +
                        '<img src="' + book.cover + '" alt="Cover of ' + book.title + '">' +
                        '<div class="featured-overlay">' +
                            '<h4>' + book.title + '</h4>' +
                            '<p>' + book.author + ' · ' + book.category + '</p>' +
                        '</div>' +
                    '</div>';
            }).join('');
        }

        /**
         * Builds a single book card's HTML markup.
         * @param {Object} book
         * @returns {string} HTML for one .book-card
         */
        function bookCardTemplate(book) {
            var formattedDate = new Date(book.uploadDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
            return '' +
                '<article class="book-card">' +
                    '<div class="book-cover">' +
                        '<span class="category-tag">' + book.category + '</span>' +
                        '<img src="' + book.cover + '" alt="Cover of ' + book.title + ' by ' + book.author + '" loading="lazy">' +
                    '</div>' +
                    '<div class="book-info">' +
                        '<h3 class="book-title">' + book.title + '</h3>' +
                        '<p class="book-author">' + book.author + '</p>' +
                        '<p class="book-desc">' + book.description + '</p>' +
                        '<div class="book-meta">' +
                            '<span><i class="fa-solid fa-file"></i> ' + book.fileSize + '</span>' +
                            '<span><i class="fa-solid fa-calendar"></i> ' + formattedDate + '</span>' +
                            '<span><i class="fa-solid fa-download"></i> ' + book.downloads.toLocaleString() + '</span>' +
                        '</div>' +
                        '<button class="book-download-btn" data-book-id="' + book.id + '">' +
                            '<i class="fa-solid fa-download"></i> Download' +
                        '</button>' +
                    '</div>' +
                '</article>';
        }

        /**
         * Re-renders the book grid for the current page of filteredBooks,
         * and re-attaches click listeners to the new "Download" buttons.
         */
        function renderBooks() {
            var start = (currentPage - 1) * BOOKS_PER_PAGE;
            var pageBooks = filteredBooks.slice(start, start + BOOKS_PER_PAGE);

            if (pageBooks.length === 0) {
                bookGrid.innerHTML = '<div class="empty-state"><i class="fa-solid fa-book-open-reader"></i><p>No books match your search. Try a different keyword or category.</p></div>';
            } else {
                bookGrid.innerHTML = pageBooks.map(bookCardTemplate).join('');
            }

            // Wire up each "Download" button to open the modal for that book
            bookGrid.querySelectorAll('.book-download-btn').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    // Compared as strings since Supabase ids are uuid strings
                    // but the built-in SAMPLE_BOOKS use plain numeric ids.
                    var bookId = btn.getAttribute('data-book-id');
                    var book = bookData.find(function (b) { return String(b.id) === bookId; });
                    if (book) openDownloadModal(book);
                });
            });

            if (resultsCount) resultsCount.textContent = filteredBooks.length;
            renderPagination();
        }

        /**
         * Rebuilds the numbered pagination controls based on how many
         * pages the current filteredBooks list needs.
         */
        function renderPagination() {
            if (!paginationEl) return;
            var totalPages = Math.max(1, Math.ceil(filteredBooks.length / BOOKS_PER_PAGE));
            var html = '';

            html += '<button id="prevPage" ' + (currentPage === 1 ? 'disabled' : '') + ' aria-label="Previous page"><i class="fa-solid fa-chevron-left"></i></button>';

            for (var i = 1; i <= totalPages; i++) {
                html += '<button class="page-num ' + (i === currentPage ? 'active' : '') + '" data-page="' + i + '">' + i + '</button>';
            }

            html += '<button id="nextPage" ' + (currentPage === totalPages ? 'disabled' : '') + ' aria-label="Next page"><i class="fa-solid fa-chevron-right"></i></button>';

            paginationEl.innerHTML = html;

            paginationEl.querySelectorAll('.page-num').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    currentPage = parseInt(btn.getAttribute('data-page'), 10);
                    renderBooks();
                    bookGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
                });
            });

            var prevBtn = document.getElementById('prevPage');
            var nextBtn = document.getElementById('nextPage');
            if (prevBtn) prevBtn.addEventListener('click', function () {
                if (currentPage > 1) { currentPage--; renderBooks(); }
            });
            if (nextBtn) nextBtn.addEventListener('click', function () {
                if (currentPage < totalPages) { currentPage++; renderBooks(); }
            });
        }

        /**
         * Renders "chip" tags for every currently active filter
         * (search term and/or category) with a small × to clear each one.
         */
        function renderActiveChips() {
            if (!activeFilterChips) return;
            var chips = [];
            var searchVal = searchInput ? searchInput.value.trim() : '';
            var categoryVal = categoryFilter ? categoryFilter.value : 'all';

            if (searchVal) {
                chips.push('<span class="chip">"' + searchVal + '" <button data-clear="search" aria-label="Clear search"><i class="fa-solid fa-xmark"></i></button></span>');
            }
            if (categoryVal !== 'all') {
                chips.push('<span class="chip">' + categoryVal + ' <button data-clear="category" aria-label="Clear category filter"><i class="fa-solid fa-xmark"></i></button></span>');
            }

            activeFilterChips.innerHTML = chips.join('');

            activeFilterChips.querySelectorAll('button[data-clear]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var type = btn.getAttribute('data-clear');
                    if (type === 'search' && searchInput) searchInput.value = '';
                    if (type === 'category' && categoryFilter) categoryFilter.value = 'all';
                    applyFilters();
                });
            });
        }

        /**
         * Filters bookData by the search box + category dropdown, sorts
         * the result according to the sort dropdown, resets to page 1,
         * and triggers a re-render. This is the single entry point that
         * every input/select change listener below calls.
         */
        function applyFilters() {
            var searchVal = searchInput ? searchInput.value.trim().toLowerCase() : '';
            var categoryVal = categoryFilter ? categoryFilter.value : 'all';
            var sortVal = sortFilter ? sortFilter.value : 'newest';

            filteredBooks = bookData.filter(function (book) {
                var matchesSearch = !searchVal ||
                    book.title.toLowerCase().indexOf(searchVal) !== -1 ||
                    book.author.toLowerCase().indexOf(searchVal) !== -1 ||
                    book.category.toLowerCase().indexOf(searchVal) !== -1;

                var matchesCategory = categoryVal === 'all' || book.category === categoryVal;

                return matchesSearch && matchesCategory;
            });

            switch (sortVal) {
                case 'oldest':
                    filteredBooks.sort(function (a, b) { return new Date(a.uploadDate) - new Date(b.uploadDate); });
                    break;
                case 'downloads':
                    filteredBooks.sort(function (a, b) { return b.downloads - a.downloads; });
                    break;
                case 'alphabetical':
                    filteredBooks.sort(function (a, b) { return a.title.localeCompare(b.title); });
                    break;
                case 'newest':
                default:
                    filteredBooks.sort(function (a, b) { return new Date(b.uploadDate) - new Date(a.uploadDate); });
                    break;
            }

            currentPage = 1;
            renderActiveChips();
            renderBooks();
        }

        // Live search as the user types (no submit button needed)
        if (searchInput) searchInput.addEventListener('input', applyFilters);
        if (categoryFilter) categoryFilter.addEventListener('change', applyFilters);
        if (sortFilter) sortFilter.addEventListener('change', applyFilters);

        /**
         * Converts one raw Supabase `books` row (snake_case columns) into
         * the shape the rest of this file already expects (matching the
         * SAMPLE_BOOKS objects above), so bookCardTemplate/renderFeatured/
         * applyFilters etc. don't need to know or care where the data
         * came from.
         * @param {Object} row - a single row from the `books` table
         */
        function mapSupabaseRowToBook(row) {
            return {
                id: row.id,                          // uuid string
                title: row.title,
                author: row.author,
                category: row.category,
                description: row.description,
                cover: row.cover_url,
                fileSize: row.file_size || '—',
                uploadDate: row.created_at,
                downloads: row.downloads || 0,
                featured: !!row.featured,
                pdfUrl: row.pdf_url                  // used by the download modal to open the real file
            };
        }

        /**
         * Fetches every book from Supabase and, if successful, replaces
         * `bookData` with the real catalog and re-renders. If Supabase
         * isn't configured, or the request fails, this quietly leaves
         * the built-in SAMPLE_BOOKS in place instead of breaking the page.
         */
        async function loadBooksFromSupabase() {
            if (!supabaseClient) return; // stay on sample data until backend setup is done

            var result = await supabaseClient
                .from('books')
                .select('*')
                .order('created_at', { ascending: false });

            if (result.error) {
                console.error('Her Library: could not load books from Supabase, keeping sample data.', result.error);
                return;
            }

            // Only switch over if the table actually has rows — an empty
            // table on a fresh project shouldn't wipe out the demo catalog.
            if (result.data && result.data.length) {
                bookData = result.data.map(mapSupabaseRowToBook);
                renderFeatured();
                applyFilters();
            }
        }

        refreshLibraryGrid = loadBooksFromSupabase;

        // Initial render on page load (sample data first, so the page is
        // never blank), then swap in the real catalog if configured.
        renderFeatured();
        applyFilters();
        loadBooksFromSupabase();

        /* ============================================================
           7. DOWNLOAD MODAL + PROGRESS, REAL FILE, DOWNLOAD COUNT
        ============================================================ */
        var downloadModal = document.getElementById('downloadModal');
        var modalClose = document.getElementById('modalClose');
        var modalCloseSuccess = document.getElementById('modalCloseSuccess');
        var modalStartDownload = document.getElementById('modalStartDownload');
        var modalConfirmState = document.getElementById('modalConfirmState');
        var modalSuccessState = document.getElementById('modalSuccessState');
        var modalProgressFill = document.getElementById('modalProgressFill');
        var modalProgressText = document.getElementById('modalProgressText');
        var modalProgressPercent = document.getElementById('modalProgressPercent');

        var downloadTimer = null;
        var currentModalBook = null;

        /** Opens the modal and populates it with the clicked book's info. */
        function openDownloadModal(book) {
            currentModalBook = book;
            document.getElementById('modalBookCover').src = book.cover;
            document.getElementById('modalBookCover').alt = 'Cover of ' + book.title;
            document.getElementById('modalBookTitle').textContent = book.title;
            document.getElementById('modalBookAuthor').textContent = book.author;
            document.getElementById('modalBookSize').textContent = book.fileSize + ' · PDF';

            // Reset to the confirmation state every time the modal opens
            modalConfirmState.style.display = 'block';
            modalSuccessState.classList.remove('is-visible');
            modalProgressFill.style.width = '0%';
            modalProgressPercent.textContent = '0%';
            modalProgressText.textContent = 'Ready to download';
            modalStartDownload.disabled = false;
            modalStartDownload.innerHTML = '<i class="fa-solid fa-download"></i> Confirm Download';

            downloadModal.classList.add('is-open');
            downloadModal.setAttribute('aria-hidden', 'false');
        }

        function closeDownloadModal() {
            downloadModal.classList.remove('is-open');
            downloadModal.setAttribute('aria-hidden', 'true');
            if (downloadTimer) { clearInterval(downloadTimer); downloadTimer = null; }
        }

        if (modalClose) modalClose.addEventListener('click', closeDownloadModal);
        if (modalCloseSuccess) modalCloseSuccess.addEventListener('click', closeDownloadModal);
        if (downloadModal) {
            downloadModal.addEventListener('click', function (e) {
                if (e.target === downloadModal) closeDownloadModal(); // click on the dark overlay
            });
        }
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && downloadModal && downloadModal.classList.contains('is-open')) {
                closeDownloadModal();
            }
        });

        /**
         * Records one download against this book's counter using the
         * atomic `increment_downloads` Postgres function (see schema.sql
         * for why a plain read-then-write update isn't used), then opens
         * the real PDF in a new tab. If Supabase isn't configured, or the
         * book has no pdfUrl (i.e. it's still sample data), this quietly
         * does nothing extra — the progress bar above was already purely
         * cosmetic either way.
         * @param {Object} book
         */
        async function recordDownloadAndOpenFile(book) {
            if (!book) return;

            if (supabaseClient) {
                var result = await supabaseClient.rpc('increment_downloads', { book_id: book.id });
                if (result.error) {
                    console.error('Her Library: could not update the download count.', result.error);
                }
            }

            if (book.pdfUrl) {
                window.open(book.pdfUrl, '_blank');
            }
        }

        /**
         * The progress bar fills over ~2 seconds (kept purely cosmetic,
         * exactly as before) then, once it completes, triggers the real
         * download-count update and file open above.
         */
        if (modalStartDownload) {
            modalStartDownload.addEventListener('click', function () {
                modalStartDownload.disabled = true;
                modalStartDownload.innerHTML = '<i class="fa-solid fa-spinner spin"></i> Downloading...';
                modalProgressText.textContent = 'Downloading...';

                var progress = 0;
                downloadTimer = setInterval(function () {
                    progress += Math.random() * 18 + 7; // uneven increments feel more "real"
                    if (progress >= 100) {
                        progress = 100;
                        clearInterval(downloadTimer);
                        downloadTimer = null;

                        setTimeout(function () {
                            modalConfirmState.style.display = 'none';
                            modalSuccessState.classList.add('is-visible');
                            recordDownloadAndOpenFile(currentModalBook);
                        }, 350);
                    }
                    modalProgressFill.style.width = progress + '%';
                    modalProgressPercent.textContent = Math.floor(progress) + '%';
                }, 220);
            });
        }
    }


    /* ================================================================
       8. UPLOAD FORM: TAGS INPUT
       Lets a contributor type a word and press Enter (or comma) to
       turn it into a removable "pill" tag stored for the live preview.
    ================================================================ */
    var tagInput = document.getElementById('tagInput');
    var tagsWrap = document.getElementById('tagsWrap');
    var currentTags = [];

    if (tagInput && tagsWrap) {
        tagInput.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                addTag(tagInput.value);
                tagInput.value = '';
            } else if (e.key === 'Backspace' && tagInput.value === '' && currentTags.length) {
                // Quick-remove the last tag when backspacing on an empty input
                currentTags.pop();
                renderTags();
            }
        });
    }

    function addTag(rawValue) {
        var value = rawValue.trim().replace(/,$/, '');
        if (!value) return;
        if (currentTags.indexOf(value) !== -1) return; // no duplicates
        if (currentTags.length >= 8) return; // reasonable cap
        currentTags.push(value);
        renderTags();
        updatePreview();
    }

    function renderTags() {
        if (!tagsWrap) return;
        tagsWrap.querySelectorAll('.tag-pill').forEach(function (pill) { pill.remove(); });

        currentTags.forEach(function (tag, index) {
            var pill = document.createElement('span');
            pill.className = 'tag-pill';
            pill.innerHTML = tag + ' <button type="button" aria-label="Remove tag ' + tag + '"><i class="fa-solid fa-xmark"></i></button>';
            pill.querySelector('button').addEventListener('click', function () {
                currentTags.splice(index, 1);
                renderTags();
                updatePreview();
            });
            tagsWrap.insertBefore(pill, tagInput);
        });
        updatePreview();
    }

    /* ================================================================
       9. UPLOAD FORM: DRAG-AND-DROP FILE ZONES
       Handles both click-to-browse (native <input type="file">) and
       drag-and-drop for the cover image and PDF upload zones.
    ================================================================ */
    function setupFileDrop(dropId, inputId, fileNameId, onFileSelected) {
        var dropZone = document.getElementById(dropId);
        var input = document.getElementById(inputId);
        var fileNameEl = document.getElementById(fileNameId);
        if (!dropZone || !input) return;

        ['dragenter', 'dragover'].forEach(function (evt) {
            dropZone.addEventListener(evt, function (e) {
                e.preventDefault();
                dropZone.classList.add('is-dragover');
            });
        });

        ['dragleave', 'drop'].forEach(function (evt) {
            dropZone.addEventListener(evt, function (e) {
                e.preventDefault();
                dropZone.classList.remove('is-dragover');
            });
        });

        dropZone.addEventListener('drop', function (e) {
            if (e.dataTransfer.files.length) {
                input.files = e.dataTransfer.files;
                handleSelection();
            }
        });

        input.addEventListener('change', handleSelection);

        function handleSelection() {
            var file = input.files[0];
            if (!file) return;
            dropZone.classList.add('has-file');
            if (fileNameEl) fileNameEl.textContent = file.name;
            if (onFileSelected) onFileSelected(file);
        }
    }

    setupFileDrop('coverDrop', 'coverFile', 'coverFileName', function (file) {
        var reader = new FileReader();
        reader.onload = function (e) {
            var previewImg = document.getElementById('previewCoverImg');
            var placeholderIcon = document.getElementById('previewPlaceholderIcon');
            if (previewImg) {
                previewImg.src = e.target.result;
                previewImg.style.display = 'block';
            }
            if (placeholderIcon) placeholderIcon.style.display = 'none';
        };
        reader.readAsDataURL(file);
        clearFieldError('group-cover');
    });

    setupFileDrop('pdfDrop', 'pdfFile', 'pdfFileName', function () {
        clearFieldError('group-pdf');
    });


    /* ================================================================
       10. UPLOAD FORM: LIVE DASHBOARD PREVIEW
       Mirrors the form's current values into the preview card on the
       right side of the Upload page in real time.
    ================================================================ */
    var uploadForm = document.getElementById('uploadForm');

    function updatePreview() {
        if (!uploadForm) return;

        var title = document.getElementById('bookTitle').value.trim();
        var author = document.getElementById('authorName').value.trim();
        var category = document.getElementById('bookCategory').value;
        var description = document.getElementById('bookDescription').value.trim();

        var previewTitle = document.getElementById('previewTitle');
        var previewAuthor = document.getElementById('previewAuthor');
        var previewDesc = document.getElementById('previewDesc');
        var previewCategory = document.getElementById('previewCategory');
        var previewTags = document.getElementById('previewTags');

        if (previewTitle) previewTitle.textContent = title || 'Your Book Title';
        if (previewAuthor) previewAuthor.textContent = author || 'Author Name';
        if (previewDesc) previewDesc.textContent = description || 'A short description of your book will appear here as you type.';

        if (previewCategory) {
            if (category) {
                previewCategory.textContent = category;
                previewCategory.style.display = 'inline-block';
            } else {
                previewCategory.style.display = 'none';
            }
        }

        if (previewTags) {
            previewTags.innerHTML = currentTags.map(function (tag) {
                return '<span>' + tag + '</span>';
            }).join('');
        }
    }

    if (uploadForm) {
        ['bookTitle', 'authorName', 'bookCategory', 'bookDescription'].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.addEventListener('input', updatePreview);
            if (el) el.addEventListener('change', updatePreview);
        });
        updatePreview(); // initial paint with placeholder text
    }


    /* ================================================================
       11. UPLOAD FORM: VALIDATION
       Runs on submit. Checks each required field, validates file type
       and size for the cover image and PDF, toggles `.has-error` on
       the relevant .form-group, and shows a success or error banner.
    ================================================================ */
    var MAX_COVER_SIZE_MB = 5;
    var MAX_PDF_SIZE_MB = 20;

    /**
     * Returns a file's extension including the dot (e.g. ".pdf"), or an
     * empty string if it has none. Used so files stored in Supabase
     * Storage keep a real extension — without one, browsers can't
     * reliably display/serve the file from its public URL.
     * @param {File} file
     */
    function getFileExtension(file) {
        var match = /\.[0-9a-z]+$/i.exec(file.name);
        return match ? match[0] : '';
    }

    /**
     * Converts a raw byte count into a human-readable "x.x MB" string,
     * matching the format the sample data already uses in book cards.
     * @param {number} bytes
     */
    function formatFileSize(bytes) {
        if (!bytes) return '';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }

    function setFieldError(groupId, hasError) {
        var group = document.getElementById(groupId);
        if (!group) return;
        group.classList.toggle('has-error', hasError);
    }

    function clearFieldError(groupId) {
        setFieldError(groupId, false);
    }

    function validateForm() {
        var isValid = true;

        var title = document.getElementById('bookTitle').value.trim();
        var author = document.getElementById('authorName').value.trim();
        var category = document.getElementById('bookCategory').value;
        var description = document.getElementById('bookDescription').value.trim();
        var pubYear = document.getElementById('pubYear').value;
        var coverFile = document.getElementById('coverFile').files[0];
        var pdfFile = document.getElementById('pdfFile').files[0];

        // Required text fields
        setFieldError('group-title', title.length === 0);
        if (title.length === 0) isValid = false;

        setFieldError('group-author', author.length === 0);
        if (author.length === 0) isValid = false;

        setFieldError('group-category', category.length === 0);
        if (category.length === 0) isValid = false;

        var descInvalid = description.length < 20;
        setFieldError('group-description', descInvalid);
        if (descInvalid) isValid = false;

        // Optional but validated-if-present field
        if (pubYear) {
            var yearNum = parseInt(pubYear, 10);
            var yearInvalid = isNaN(yearNum) || yearNum < 1400 || yearNum > 2026;
            setFieldError('group-year', yearInvalid);
            if (yearInvalid) isValid = false;
        } else {
            clearFieldError('group-year');
        }

        // Cover image: required, must be PNG/JPG, must be under the size limit
        var coverInvalid = !coverFile ||
            !/\.(png|jpe?g)$/i.test(coverFile.name) ||
            coverFile.size > MAX_COVER_SIZE_MB * 1024 * 1024;
        setFieldError('group-cover', coverInvalid);
        if (coverInvalid) isValid = false;

        // PDF: required, must be a .pdf, must be under the size limit
        var pdfInvalid = !pdfFile ||
            !/\.pdf$/i.test(pdfFile.name) ||
            pdfFile.size > MAX_PDF_SIZE_MB * 1024 * 1024;
        setFieldError('group-pdf', pdfInvalid);
        if (pdfInvalid) isValid = false;

        return isValid;
    }

    if (uploadForm) {
        var errorBanner = document.getElementById('formErrorBanner');
        var errorBannerText = errorBanner ? errorBanner.querySelector('span') : null;
        var errorBannerDefaultText = errorBannerText ? errorBannerText.textContent : '';
        var successBanner = document.getElementById('formSuccessBanner');
        var submitBtn = uploadForm.querySelector('button[type="submit"]');
        var submitBtnDefaultHTML = submitBtn ? submitBtn.innerHTML : '';

        /** Resets the upload form's inputs, tags, previews and drop zones back to empty. */
        function resetUploadForm() {
            uploadForm.reset();
            currentTags = [];
            renderTags();
            updatePreview();

            ['coverDrop', 'pdfDrop'].forEach(function (id) {
                var zone = document.getElementById(id);
                if (zone) zone.classList.remove('has-file');
            });
            var coverFileName = document.getElementById('coverFileName');
            var pdfFileName = document.getElementById('pdfFileName');
            if (coverFileName) coverFileName.textContent = '';
            if (pdfFileName) pdfFileName.textContent = '';

            var previewImg = document.getElementById('previewCoverImg');
            var placeholderIcon = document.getElementById('previewPlaceholderIcon');
            if (previewImg) { previewImg.style.display = 'none'; previewImg.src = ''; }
            if (placeholderIcon) placeholderIcon.style.display = 'block';
        }

        uploadForm.addEventListener('submit', async function (e) {
            e.preventDefault();

            var valid = validateForm();

            if (successBanner) successBanner.classList.remove('is-visible');
            if (errorBanner) errorBanner.classList.remove('is-visible');

            if (!valid) {
                if (errorBannerText) errorBannerText.textContent = errorBannerDefaultText;
                if (errorBanner) errorBanner.classList.add('is-visible');
                // Scroll to the first invalid field so the user can find it immediately
                var firstError = uploadForm.querySelector('.has-error');
                if (firstError) firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }

            var coverFile = document.getElementById('coverFile').files[0];
            var pdfFile = document.getElementById('pdfFile').files[0];

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fa-solid fa-spinner spin"></i> Uploading...';
            }

            try {
                // Only talk to Supabase if it's actually configured — otherwise
                // this falls straight through to the same "success" state as
                // before, so the form still demos fine with no backend set up.
                if (supabaseClient) {
                    // 1. Upload both files to their storage buckets. Keeping the
                    //    original extension matters — without it, the public URL
                    //    won't reliably display/serve as an image or PDF.
                    var coverPath = 'cover-' + Date.now() + getFileExtension(coverFile);
                    var pdfPath = 'pdf-' + Date.now() + getFileExtension(pdfFile);

                    var coverUpload = await supabaseClient.storage.from('covers').upload(coverPath, coverFile);
                    if (coverUpload.error) throw coverUpload.error;

                    var pdfUpload = await supabaseClient.storage.from('pdfs').upload(pdfPath, pdfFile);
                    if (pdfUpload.error) throw pdfUpload.error;

                    // 2. Turn the uploaded storage paths into public URLs
                    var coverUrl = supabaseClient.storage.from('covers').getPublicUrl(coverUpload.data.path).data.publicUrl;
                    var pdfUrl = supabaseClient.storage.from('pdfs').getPublicUrl(pdfUpload.data.path).data.publicUrl;

                    // 3. Insert the new row into the books table
                    var pubYearVal = document.getElementById('pubYear').value;
                    var insertResult = await supabaseClient.from('books').insert({
                        title: document.getElementById('bookTitle').value.trim(),
                        author: document.getElementById('authorName').value.trim(),
                        category: document.getElementById('bookCategory').value,
                        description: document.getElementById('bookDescription').value.trim(),
                        publisher: document.getElementById('publisher').value.trim() || null,
                        pub_year: pubYearVal ? parseInt(pubYearVal, 10) : null,
                        tags: currentTags.join(','),
                        cover_url: coverUrl,
                        pdf_url: pdfUrl,
                        file_size: formatFileSize(pdfFile.size)
                    });
                    if (insertResult.error) throw insertResult.error;

                    // Refresh the library grid so the new book appears right
                    // away — only relevant on single-page.html, where the
                    // Library section lives on the same page as this form.
                    if (typeof refreshLibraryGrid === 'function') {
                        await refreshLibraryGrid();
                    }
                }

                if (successBanner) successBanner.classList.add('is-visible');
                successBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
                resetUploadForm();

            } catch (err) {
                console.error('Her Library: upload failed.', err);
                if (errorBannerText) errorBannerText.textContent = 'Something went wrong uploading your book. Please try again.';
                if (errorBanner) {
                    errorBanner.classList.add('is-visible');
                    errorBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = submitBtnDefaultHTML;
                }
            }
        });

        // Clear each field's error state as soon as the user starts fixing it
        document.getElementById('bookTitle').addEventListener('input', function () { clearFieldError('group-title'); });
        document.getElementById('authorName').addEventListener('input', function () { clearFieldError('group-author'); });
        document.getElementById('bookCategory').addEventListener('change', function () { clearFieldError('group-category'); });
        document.getElementById('bookDescription').addEventListener('input', function () {
            if (this.value.trim().length >= 20) clearFieldError('group-description');
        });
        document.getElementById('pubYear').addEventListener('input', function () { clearFieldError('group-year'); });
    }

});
