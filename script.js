// Enhanced Timesheet System JavaScript
class TimesheetSystem {
    constructor() {
        this.summaryData = [];
        this.validator = new TimesheetValidator();
        this.projects = [
            { id: 'PRJ2377498', name: 'LO EDA - EDW Production Grouper Data Support', allocatedHours: 200 },
            { id: 'PRJ2097108', name: 'DECOM Others', allocatedHours: 300 },
            { id: 'PRJ2479932', name: 'MDL Prompt Pay', allocatedHours: 150 },
            { id: 'PRJ2100926', name: 'CHIPS/NASCO LEGACY DECOMMISSION', allocatedHours: 250 },
            { id: 'PRJ2444765', name: 'Enterprise Non-Participating Central Facets', allocatedHours: 180 },
            { id: 'PRJ2100948', name: 'NY Centers Health Plan Med Claims', allocatedHours: 120 },
            { id: 'PRJ1781007', name: 'EyeMed Claims - zero paid and denied RX data', allocatedHours: 100 },
            { id: 'PRJ2377498-2', name: 'LO EDA - EDW Production Grouper Data Support (Phase 2)', allocatedHours: 160 },
            { id: 'PRJ1692397', name: 'BCBSA MDL Prompt Pay', allocatedHours: 400 }
        ];
        
        // Weekly timesheet data structure
        this.weeklyData = {};
        this.currentWeek = this.getCurrentWeek();
        this.selectedMember = null;
        
        // Workforce planning data
        this.workingDaysInMonth = 22; // Default working days
        this.memberPTO = {}; // PTO days per member
        
        this.init();
    }

    init() {
        console.log('Initializing Timesheet System...');
        
        // IMMEDIATE TEST - Check if localStorage is working
        try {
            localStorage.setItem('test', 'working');
            const testResult = localStorage.getItem('test');
            console.log('🧪 localStorage test:', testResult === 'working' ? 'WORKING' : 'FAILED');
            localStorage.removeItem('test');
        } catch (error) {
            console.error('🚨 localStorage is NOT working:', error);
        }
        
        this.loadData(); // Load saved data first, fallback to sample data if none exists
        this.calculateAllTotals();
        this.bindEvents();
        this.renderSummaryTable();
        this.renderDetailsTable();
        this.renderProjectsView();
        this.renderMembersView();
        this.renderWeeklyView();
        this.updateStats();
        
        // FORCE SAVE on initialization to ensure data is stored
        setTimeout(() => {
            console.log('🔄 Force saving data on initialization...');
            this.saveData();
        }, 1000);
        
        // Add debug button event handlers
        this.setupDebugButtons();
        
        console.log('Timesheet System initialized successfully');
    }

    updateTableHeadersFromProjects() {
        console.log('🔄 Updating table headers from projects data...');
        
        const headerRow = document.querySelector('#detailsTable thead tr');
        if (!headerRow) {
            console.error('❌ Could not find table header row');
            return;
        }

        // Remove all existing project headers
        const existingHeaders = headerRow.querySelectorAll('.project-header');
        existingHeaders.forEach(header => header.remove());

        // Find the insertion point (after "Team Member" column)
        const teamMemberHeader = headerRow.querySelector('th:first-child');
        let insertAfter = teamMemberHeader;

        // Add headers for each project in the current projects array
        this.projects.forEach(project => {
            const th = document.createElement('th');
            th.className = 'project-header';
            th.dataset.project = project.id;
            th.innerHTML = `${project.id}<br>${project.name}`;
            
            // Insert after the previous header
            insertAfter.insertAdjacentElement('afterend', th);
            insertAfter = th;
        });

        // Add release date row after project headers
        this.addReleaseDateRow();

        console.log('✅ Table headers updated with', this.projects.length, 'projects');
        console.log('📋 Current projects:', this.projects.map(p => `${p.id}: ${p.name}`));
    }

    addReleaseDateRow() {
        const thead = document.querySelector('#detailsTable thead');
        if (!thead) return;

        // Remove existing release date row if it exists
        const existingReleaseDateRow = thead.querySelector('.release-date-row');
        if (existingReleaseDateRow) {
            existingReleaseDateRow.remove();
        }

        // Create release date row
        const releaseDateRow = document.createElement('tr');
        releaseDateRow.className = 'release-date-row';
        
        // Generate release date cells dynamically
        const releaseDateCells = this.projects.map(project => {
            const releaseDate = this.formatReleaseDate(project.releaseDate);
            return `<td class="release-date-cell">${releaseDate}</td>`;
        }).join('');
        
        releaseDateRow.innerHTML = `
            <td class="release-date-label">RELEASE DATE</td>
            ${releaseDateCells}
            <td class="release-date-spacer">-</td>
            <td class="release-date-spacer">-</td>
            <td class="release-date-spacer">-</td>
            <td class="release-date-spacer">-</td>
            <td class="release-date-spacer">-</td>
        `;
        
        // Insert the release date row after the header row
        const headerRow = thead.querySelector('tr:first-child');
        headerRow.insertAdjacentElement('afterend', releaseDateRow);
        
        console.log('✅ Release date row added');
    }

    formatReleaseDate(dateValue) {
        if (!dateValue) return 'TBD';
        
        try {
            let date;
            
            // Handle Excel serial date numbers
            if (typeof dateValue === 'number') {
                // Excel date serial number (days since 1900-01-01)
                const excelEpoch = new Date(1900, 0, 1);
                date = new Date(excelEpoch.getTime() + (dateValue - 2) * 24 * 60 * 60 * 1000);
            } 
            // Handle string dates
            else if (typeof dateValue === 'string') {
                // Try to parse various date formats
                const cleanDate = dateValue.trim();
                
                // Check if it's already in a good format (like "Q1 2024", "2024-Q1", etc.)
                if (cleanDate.match(/^(Q[1-4]\s+\d{4}|\d{4}-Q[1-4]|[A-Za-z]+\s+\d{4})$/)) {
                    return cleanDate;
                }
                
                date = new Date(cleanDate);
            } 
            // Handle Date objects
            else if (dateValue instanceof Date) {
                date = dateValue;
            } 
            else {
                return String(dateValue);
            }
            
            // Check if date is valid
            if (isNaN(date.getTime())) {
                return String(dateValue);
            }
            
            // Format as MM/DD/YYYY
            const month = (date.getMonth() + 1).toString().padStart(2, '0');
            const day = date.getDate().toString().padStart(2, '0');
            const year = date.getFullYear();
            
            return `${month}/${day}/${year}`;
            
        } catch (error) {
            console.warn('Error formatting date:', dateValue, error);
            return String(dateValue) || 'TBD';
        }
    }

    setupDebugButtons() {
        // Save Data Button
        const saveBtn = document.getElementById('saveDataBtn');
        if (saveBtn) {
            saveBtn.addEventListener('click', () => {
                console.log('🔄 Manual save triggered...');
                this.saveData();
            });
        }

        // Test Storage Button
        const testBtn = document.getElementById('testStorageBtn');
        if (testBtn) {
            testBtn.addEventListener('click', () => {
                this.testLocalStorage();
            });
        }

        // Clear Storage Button
        const clearBtn = document.getElementById('clearStorageBtn');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                if (confirm('Are you sure you want to clear ALL saved data? This cannot be undone!')) {
                    this.clearAllData();
                }
            });
        }

        // Export Data Button
        const exportBtn = document.getElementById('exportDataBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.exportData();
            });
        }
    }

    testLocalStorage() {
        console.log('🧪 Testing localStorage functionality...');
        
        try {
            // Test basic localStorage
            localStorage.setItem('test', 'working');
            const testResult = localStorage.getItem('test');
            console.log('✅ Basic localStorage test:', testResult === 'working' ? 'PASSED' : 'FAILED');
            localStorage.removeItem('test');

            // Check current data
            const keys = ['timesheetData', 'timesheetAllocatedHours', 'timesheetWeeklyData', 'memberPTO'];
            keys.forEach(key => {
                const data = localStorage.getItem(key);
                console.log(`📦 ${key}:`, data ? 'EXISTS' : 'MISSING', data ? `(${data.length} chars)` : '');
            });

            // Test saving current data
            console.log('🔄 Testing save current data...');
            this.saveData();

            alert('localStorage test completed! Check console for results.');
        } catch (error) {
            console.error('❌ localStorage test FAILED:', error);
            alert('localStorage test FAILED! Check console for details.');
        }
    }

    clearAllData() {
        console.log('🗑️ Clearing all localStorage data...');
        
        const keys = ['timesheetData', 'timesheetAllocatedHours', 'timesheetWeeklyData', 'memberPTO'];
        keys.forEach(key => {
            localStorage.removeItem(key);
            console.log(`🗑️ Cleared ${key}`);
        });

        alert('All data cleared! Page will reload with default data.');
        location.reload();
    }

    loadData() {
        // Try to load saved data from localStorage
        const savedData = localStorage.getItem('timesheetData');
        const savedAllocatedHours = localStorage.getItem('timesheetAllocatedHours');
        const savedWeeklyData = localStorage.getItem('timesheetWeeklyData');
        
        console.log('🔍 Checking localStorage for saved data...');
        console.log('- timesheetData exists:', !!savedData);
        console.log('- timesheetAllocatedHours exists:', !!savedAllocatedHours);
        console.log('- timesheetWeeklyData exists:', !!savedWeeklyData);
        
        if (savedData) {
            try {
                const data = JSON.parse(savedData);
                console.log('📦 Parsing saved data...', data);
                
                // Load main data
                if (data.summary && Array.isArray(data.summary)) {
                    this.summaryData = data.summary;
                    console.log('✅ Summary data loaded:', this.summaryData.length, 'items');
                }
                if (data.details && Array.isArray(data.details)) {
                    this.detailsData = data.details;
                    console.log('✅ Details data loaded:', this.detailsData.length, 'items');
                }
                if (data.projects && Array.isArray(data.projects)) {
                    this.projects = data.projects;
                    console.log('✅ Projects loaded from saved data:', this.projects.length, 'projects');
                    console.log('📋 Project list:', this.projects.map(p => `${p.id}: ${p.name}`));
                } else {
                    console.log('⚠️ No projects found in saved data, keeping default projects');
                }
                
                console.log('✅ Saved data loaded successfully');
                
                // Update table headers immediately after loading projects
                setTimeout(() => {
                    this.updateTableHeadersFromProjects();
                }, 100);
                
            } catch (error) {
                console.error('❌ Error loading saved data:', error);
                console.log('Loading sample data as fallback...');
                this.loadSampleData();
            }
        } else {
            console.log('❌ No saved data found, loading sample data...');
            this.loadSampleData();
        }
        
        // Load allocated hours data
        if (savedAllocatedHours) {
            try {
                this.memberAllocatedHours = JSON.parse(savedAllocatedHours);
                console.log('✅ Allocated hours data loaded:', Object.keys(this.memberAllocatedHours).length, 'members');
            } catch (error) {
                console.error('❌ Error loading allocated hours:', error);
                this.memberAllocatedHours = {};
            }
        } else {
            console.log('❌ No allocated hours data found');
            this.memberAllocatedHours = {};
        }
        
        // Load weekly timesheet data
        if (savedWeeklyData) {
            try {
                this.weeklyAssignments = JSON.parse(savedWeeklyData);
                console.log('✅ Weekly timesheet data loaded:', Object.keys(this.weeklyAssignments).length, 'members');
            } catch (error) {
                console.error('❌ Error loading weekly data:', error);
                this.weeklyAssignments = {};
            }
        } else {
            console.log('❌ No weekly timesheet data found');
            this.weeklyAssignments = {};
        }
        
        // Load PTO data
        const savedPTOData = localStorage.getItem('memberPTO');
        if (savedPTOData) {
            try {
                this.memberPTO = JSON.parse(savedPTOData);
                console.log('✅ PTO data loaded:', Object.keys(this.memberPTO).length, 'members');
                console.log('📋 PTO data:', this.memberPTO);
            } catch (error) {
                console.error('❌ Error loading PTO data:', error);
                this.memberPTO = {};
            }
        } else {
            console.log('❌ No PTO data found');
            this.memberPTO = {};
        }
    }

    loadSampleData() {
        // Sample data based on your Excel sheets
        this.summaryData = [
            {
                id: 1,
                team: 'WF',
                projectName: 'Holiday/PTO/Carry Over',
                projectId: '',
                resourceName: '',
                anthemId: 13,
                hoursToAllocate: 13,
                startDate: '4/1/2026',
                endDate: '4/30/2026',
                days: 1.6,
                hrs: 13,
                used: 0,
                remaining: 13,
                assignedTotal: 88,
                usedTotal: 0,
                week1: 0,
                week2: 0,
                week3: 0,
                week4: 40,
                week5: 40
            },
            {
                id: 2,
                team: 'WF',
                projectName: '',
                projectId: '',
                resourceName: '',
                anthemId: 16,
                hoursToAllocate: 10,
                startDate: '4/1/2026',
                endDate: '4/30/2026',
                days: 1.3,
                hrs: 10,
                used: 0,
                remaining: 10,
                assignedTotal: 88,
                usedTotal: 0,
                week1: 0,
                week2: 0,
                week3: 0,
                week4: 40,
                week5: 40
            }
        ];

        // Initialize PTO data for team members
        this.memberPTO = {
            'Balasubramaniyan, Vinoth': 2,
            'Kumar, Saurav': 1,
            'N, Sarika': 0,
            'Jayavelu, Sujal G': 3,
            'Das, Ratnadeep': 1,
            'Nemboodiri, Sreyas': 0,
            'Swaminathan, Meenakshi': 2,
            'Mandlik, Megha': 1,
            'Pabbesetty, Lakshmi': 0
        };

        this.detailsData = [
            {
                id: 1,
                teamMember: 'Balasubramaniyan, Vinoth',
                PRJ2377498: 18,
                PRJ2097108: 30,
                PRJ2479932: 0,
                PRJ2100926: 0,
                PRJ2444765: 32,
                PRJ2100948: 0,
                PRJ1781007: 18,
                'PRJ2377498-2': 0,
                PRJ1692397: 70,
                totalHours: 168
            },
            {
                id: 2,
                teamMember: 'Kumar, Saurav',
                PRJ2377498: 20,
                PRJ2097108: 30,
                PRJ2479932: 0,
                PRJ2100926: 0,
                PRJ2444765: 46,
                PRJ2100948: 0,
                PRJ1781007: 0,
                'PRJ2377498-2': 0,
                PRJ1692397: 80,
                totalHours: 176
            },
            {
                id: 3,
                teamMember: 'N, Sarika',
                PRJ2377498: 35,
                PRJ2097108: 41,
                PRJ2479932: 0,
                PRJ2100926: 0,
                PRJ2444765: 0,
                PRJ2100948: 24,
                PRJ1781007: 0,
                'PRJ2377498-2': 0,
                PRJ1692397: 60,
                totalHours: 160
            },
            {
                id: 4,
                teamMember: 'Jayavelu, Sujal G',
                PRJ2377498: 0,
                PRJ2097108: 10,
                PRJ2479932: 20,
                PRJ2100926: 0,
                PRJ2444765: 12,
                PRJ2100948: 6,
                PRJ1781007: 0,
                'PRJ2377498-2': 60,
                PRJ1692397: 36,
                totalHours: 144
            },
            {
                id: 5,
                teamMember: 'Das, Ratnadeep',
                PRJ2377498: 0,
                PRJ2097108: 10,
                PRJ2479932: 60,
                PRJ2100926: 0,
                PRJ2444765: 12,
                PRJ2100948: 8,
                PRJ1781007: 0,
                'PRJ2377498-2': 86,
                PRJ1692397: 0,
                totalHours: 176
            },
            {
                id: 6,
                teamMember: 'Nemboodiri, Sreyas',
                PRJ2377498: 0,
                PRJ2097108: 13,
                PRJ2479932: 10,
                PRJ2100926: 0,
                PRJ2444765: 25,
                PRJ2100948: 0,
                PRJ1781007: 0,
                'PRJ2377498-2': 0,
                PRJ1692397: 0,
                totalHours: 48
            },
            {
                id: 7,
                teamMember: 'Swaminathan, Meenakshi',
                PRJ2377498: 25,
                PRJ2097108: 0,
                PRJ2479932: 0,
                PRJ2100926: 0,
                PRJ2444765: 46,
                PRJ2100948: 0,
                PRJ1781007: 0,
                'PRJ2377498-2': 0,
                PRJ1692397: 50,
                totalHours: 121
            },
            {
                id: 8,
                teamMember: 'Mandlik, Megha',
                PRJ2377498: 0,
                PRJ2097108: 55,
                PRJ2479932: 0,
                PRJ2100926: 0,
                PRJ2444765: 0,
                PRJ2100948: 0,
                PRJ1781007: 18,
                'PRJ2377498-2': 0,
                PRJ1692397: 70,
                totalHours: 143
            },
            {
                id: 9,
                teamMember: 'Pabbesetty, Lakshmi',
                PRJ2377498: 43,
                PRJ2097108: 0,
                PRJ2479932: 10,
                PRJ2100926: 0,
                PRJ2444765: 43,
                PRJ2100948: 32,
                PRJ1781007: 0,
                'PRJ2377498-2': 32,
                PRJ1692397: 0,
                totalHours: 160
            }
        ];
    }

    bindEvents() {
        // Tab switching
        const tabButtons = document.querySelectorAll('.tab-btn');
        console.log('Found tab buttons:', tabButtons.length);
        
        tabButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const button = e.target.closest('.tab-btn');
                if (button && button.dataset.tab) {
                    console.log('Switching to tab:', button.dataset.tab);
                    this.switchTab(button.dataset.tab);
                }
            });
        });

        // Add row/member buttons - check if elements exist
        const addRowBtn = document.getElementById('addRowBtn');
        if (addRowBtn) {
            addRowBtn.addEventListener('click', () => {
                this.addNewResource();
            });
        }

        const addMemberBtn = document.getElementById('addMemberBtn');
        if (addMemberBtn) {
            addMemberBtn.addEventListener('click', () => {
                this.addNewMember();
            });
        }

        // Save and export buttons - check if elements exist
        const saveBtn = document.getElementById('saveBtn');
        if (saveBtn) {
            saveBtn.addEventListener('click', () => {
                this.saveData();
            });
        }

        const exportBtn = document.getElementById('exportBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.exportData();
            });
        }

        // Modal events - check if elements exist
        const closeBtn = document.querySelector('.close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                this.closeModal();
            });
        }

        const cancelBtn = document.getElementById('cancelBtn');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => {
                this.closeModal();
            });
        }

        // Filter events - check if elements exist
        const searchFilter = document.getElementById('searchFilter');
        if (searchFilter) {
            searchFilter.addEventListener('input', (e) => {
                this.filterDetailsTable(e.target.value);
            });
        }

        // Project filter events - check if elements exist
        const projectFilter = document.getElementById('projectFilter');
        if (projectFilter) {
            projectFilter.addEventListener('change', (e) => {
                this.filterProjectsView(e.target.value);
            });
        }

        const searchProject = document.getElementById('searchProject');
        if (searchProject) {
            searchProject.addEventListener('input', (e) => {
                this.searchProjectMembers(e.target.value);
            });
        }

        // Member filter events - check if elements exist
        const memberFilter = document.getElementById('memberFilter');
        if (memberFilter) {
            memberFilter.addEventListener('change', (e) => {
                this.filterMembersView(e.target.value);
            });
        }

        const workloadFilter = document.getElementById('workloadFilter');
        if (workloadFilter) {
            workloadFilter.addEventListener('change', (e) => {
                this.filterByWorkload(e.target.value);
            });
        }

        // Weekly entry events - check if elements exist
        const memberSelect = document.getElementById('memberSelect');
        if (memberSelect) {
            memberSelect.addEventListener('change', (e) => {
                this.selectedMember = e.target.value;
                this.renderWeeklyTimesheet();
            });
        }

        const prevWeek = document.getElementById('prevWeek');
        if (prevWeek) {
            prevWeek.addEventListener('click', () => {
                this.navigateWeek(-1);
            });
        }

        const nextWeek = document.getElementById('nextWeek');
        if (nextWeek) {
            nextWeek.addEventListener('click', () => {
                this.navigateWeek(1);
            });
        }

        const saveWeeklyData = document.getElementById('saveWeeklyData');
        if (saveWeeklyData) {
            saveWeeklyData.addEventListener('click', () => {
                this.saveWeeklyTimesheet();
            });
        }
    }

    switchTab(tabName) {
        if (!tabName) return;
        
        try {
            // Update tab buttons
            document.querySelectorAll('.tab-btn').forEach(btn => {
                btn.classList.remove('active');
            });
            
            const activeTabBtn = document.querySelector(`[data-tab="${tabName}"]`);
            if (activeTabBtn) {
                activeTabBtn.classList.add('active');
            }

            // Update tab content
            document.querySelectorAll('.tab-content').forEach(content => {
                content.classList.remove('active');
            });
            
            const activeTabContent = document.getElementById(tabName);
            if (activeTabContent) {
                activeTabContent.classList.add('active');
            }
        } catch (error) {
            console.error('Error switching tabs:', error);
        }
    }

    renderSummaryTable() {
        const tbody = document.getElementById('summaryTableBody');
        if (!tbody) return;
        
        tbody.innerHTML = '';

        this.summaryData.forEach(row => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${row.team}</td>
                <td class="editable" data-field="projectName" data-id="${row.id}">${row.projectName}</td>
                <td class="editable" data-field="projectId" data-id="${row.id}">${row.projectId}</td>
                <td class="editable" data-field="resourceName" data-id="${row.id}">${row.resourceName}</td>
                <td class="editable" data-field="anthemId" data-id="${row.id}">${row.anthemId}</td>
                <td class="editable" data-field="hoursToAllocate" data-id="${row.id}">${row.hoursToAllocate}</td>
                <td class="editable" data-field="startDate" data-id="${row.id}">${row.startDate}</td>
                <td class="editable" data-field="endDate" data-id="${row.id}">${row.endDate}</td>
                <td class="calculated">${row.days}</td>
                <td class="calculated">${row.hrs}</td>
                <td class="editable" data-field="used" data-id="${row.id}">${row.used}</td>
                <td class="calculated remaining">${row.remaining}</td>
                <td class="calculated">${row.assignedTotal}</td>
                <td class="calculated">${row.usedTotal}</td>
                <td class="editable" data-field="week1" data-id="${row.id}">${row.week1}</td>
                <td class="editable" data-field="week2" data-id="${row.id}">${row.week2}</td>
                <td class="editable" data-field="week3" data-id="${row.id}">${row.week3}</td>
                <td class="editable" data-field="week4" data-id="${row.id}">${row.week4}</td>
                <td class="editable" data-field="week5" data-id="${row.id}">${row.week5}</td>
                <td>
                    <button class="btn btn-sm btn-danger" onclick="timesheetSystem.deleteRow('summary', ${row.id})">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });

        // Add click events for editable cells
        document.querySelectorAll('.editable').forEach(cell => {
            cell.addEventListener('click', (e) => {
                this.editCell(e.target);
            });
        });

        // Add working days input listener
        const workingDaysInput = document.getElementById('workingDaysInput');
        if (workingDaysInput) {
            workingDaysInput.addEventListener('change', (e) => {
                this.updateWorkingDays(e.target.value);
            });
        }

        // Add Excel upload functionality
        const uploadExcelBtn = document.getElementById('uploadExcelBtn');
        const excelUpload = document.getElementById('excelUpload');
        
        if (uploadExcelBtn && excelUpload) {
            uploadExcelBtn.addEventListener('click', () => {
                excelUpload.click();
            });
            
            excelUpload.addEventListener('change', (e) => {
                this.handleExcelUpload(e);
            });
        }
    }

    renderDetailsTable() {
        // Ensure totals are calculated before rendering
        this.calculateAllTotals();
        
        const tbody = document.getElementById('detailsTableBody');
        tbody.innerHTML = '';

        // Add Approved Hours row first - dynamically based on current projects
        const approvedRow = document.createElement('tr');
        approvedRow.classList.add('approved-hours-row');
        
        // Generate approved cells dynamically
        const approvedCells = this.projects.map(project => 
            `<td class="editable approved-cell project-cell" data-field="${project.id}" data-type="approved">${this.getProjectAllocatedHours(project.id)}</td>`
        ).join('');
        
        approvedRow.innerHTML = `
            <td class="team-member approved-hours-label">APPROVED HOURS</td>
            ${approvedCells}
            <td class="total-cell approved-total">${this.getTotalApprovedHours()}</td>
            <td class="capacity-cell">-</td>
            <td class="capacity-cell">-</td>
            <td class="capacity-cell">-</td>
            <td class="capacity-cell">-</td>
        `;
        tbody.appendChild(approvedRow);

        this.detailsData.forEach(row => {
            const tr = document.createElement('tr');
            const isTotal = row.isTotal;
            const isApprovedSummary = row.isApprovedSummary;
            const isAssignedSummary = row.isAssignedSummary;
            const isRemainingSummary = row.isRemainingSummary;
            const isSummaryRow = isTotal || isApprovedSummary || isAssignedSummary || isRemainingSummary;
            
            let cellClass, teamMemberClass, rowClass = '';
            
            if (isApprovedSummary) {
                cellClass = 'summary-cell approved-summary-cell';
                teamMemberClass = 'team-member approved-summary-label';
                rowClass = 'approved-summary-row';
            } else if (isAssignedSummary) {
                cellClass = 'summary-cell assigned-summary-cell';
                teamMemberClass = 'team-member assigned-summary-label';
                rowClass = 'assigned-summary-row';
            } else if (isRemainingSummary) {
                cellClass = 'summary-cell remaining-summary-cell';
                teamMemberClass = 'team-member remaining-summary-label';
                rowClass = 'remaining-summary-row';
            } else if (isTotal) {
                cellClass = 'total-row-cell';
                teamMemberClass = 'team-member total-row-member';
                rowClass = 'total-row';
            } else {
                cellClass = 'editable project-cell';
                teamMemberClass = 'team-member';
            }
            
            tr.className = rowClass;
            
            // Generate cells with over-allocation highlighting for remaining hours
            const generateCell = (field, value) => {
                let cellContent = value || '';
                let cellClasses = cellClass + ' project-cell'; // Ensure project-cell class is always added
                
                if (isRemainingSummary && value < 0) {
                    cellClasses += ' over-allocated-cell';
                }
                
                if (isSummaryRow) {
                    return `<td class="${cellClasses}">${cellContent}</td>`;
                } else {
                    return `<td class="${cellClasses}" data-field="${field}" data-id="${row.id}">${cellContent}</td>`;
                }
            };
            
            // Generate project cells dynamically based on current projects
            const projectCells = this.projects.map(project => 
                generateCell(project.id, row[project.id])
            ).join('');
            
            tr.innerHTML = `
                <td class="${teamMemberClass}">${row.teamMember}</td>
                ${projectCells}
                <td class="total-cell ${isTotal ? 'grand-total' : isSummaryRow ? 'summary-total' : ''} ${isRemainingSummary && row.totalHours < 0 ? 'over-allocated-total' : ''}">${row.totalHours}</td>
                ${this.generateCapacityColumns(row, isSummaryRow)}
            `;
            
            tbody.appendChild(tr);
        });

        // Remove existing event listeners to prevent memory leaks
        if (this.handleCellClick) {
            tbody.removeEventListener('click', this.handleCellClick);
            tbody.removeEventListener('blur', this.handleCellBlur);
        }
        
        // Add new listeners with event delegation
        this.handleCellClick = (e) => {
            if ((e.target.classList.contains('project-cell') && !e.target.classList.contains('total-row-cell')) ||
                e.target.classList.contains('approved-cell') ||
                (e.target.classList.contains('pto-cell') && e.target.dataset.type === 'pto')) {
                this.editCell(e.target);
            }
        };
        
        this.handleCellBlur = (e) => {
            if ((e.target.classList.contains('project-cell') && !e.target.classList.contains('total-row-cell')) ||
                e.target.classList.contains('approved-cell') ||
                (e.target.classList.contains('pto-cell') && e.target.dataset.type === 'pto')) {
                this.updateProjectHours(e.target);
            }
        };
        
        tbody.addEventListener('click', this.handleCellClick.bind(this));
        tbody.addEventListener('blur', this.handleCellBlur.bind(this), true);
        
        // Add approved hours row at the bottom
        const bottomApprovedRow = document.createElement('tr');
        bottomApprovedRow.classList.add('approved-hours-row', 'bottom-approved-row');
        
        // Generate approved cells dynamically for bottom row
        const bottomApprovedCells = this.projects.map(project => 
            `<td class="editable approved-cell project-cell" data-field="${project.id}" data-type="approved">${this.getProjectAllocatedHours(project.id)}</td>`
        ).join('');
        
        bottomApprovedRow.innerHTML = `
            <td class="team-member approved-hours-label">APPROVED HOURS</td>
            ${bottomApprovedCells}
            <td class="total-cell approved-total">${this.getTotalApprovedHours()}</td>
            <td class="capacity-cell">-</td>
            <td class="capacity-cell">-</td>
            <td class="capacity-cell">-</td>
            <td class="capacity-cell">-</td>
        `;
        tbody.appendChild(bottomApprovedRow);
        
        // Add event listeners for editable project headers
        this.addProjectHeaderEditListeners();
    }

    addProjectHeaderEditListeners() {
        const projectHeaders = document.querySelectorAll('.project-header');
        projectHeaders.forEach(header => {
            // Skip if already has editing interface
            if (header.querySelector('.project-header-edit')) {
                return;
            }
            
            // Remove existing listeners to prevent duplicates
            header.replaceWith(header.cloneNode(true));
            const newHeader = document.querySelector(`[data-project="${header.dataset.project}"]`);
            
            newHeader.style.cursor = 'pointer';
            newHeader.style.position = 'relative';
            
            // Add hover effect
            const mouseEnterHandler = () => {
                if (!newHeader.querySelector('.project-header-edit')) {
                    newHeader.style.backgroundColor = '#e3f2fd';
                    newHeader.style.boxShadow = 'inset 0 0 0 2px #2196f3';
                }
            };
            
            const mouseLeaveHandler = () => {
                if (!newHeader.querySelector('.project-header-edit')) {
                    newHeader.style.backgroundColor = '';
                    newHeader.style.boxShadow = '';
                }
            };
            
            const clickHandler = () => {
                if (!newHeader.querySelector('.project-header-edit')) {
                    this.editProjectHeader(newHeader);
                }
            };
            
            newHeader.addEventListener('mouseenter', mouseEnterHandler);
            newHeader.addEventListener('mouseleave', mouseLeaveHandler);
            newHeader.addEventListener('click', clickHandler);
        });
    }

    handleExcelUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        console.log('📊 Processing Excel file:', file.name);
        
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                
                // Get the first worksheet
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                
                // Convert to JSON
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
                
                console.log('📋 Excel data loaded:', jsonData);
                
                // Process the Excel data
                this.processExcelProjectData(jsonData);
                
            } catch (error) {
                console.error('❌ Error processing Excel file:', error);
                alert('Error processing Excel file. Please check the file format.');
            }
        };
        
        reader.readAsArrayBuffer(file);
        
        // Clear the input so the same file can be uploaded again
        event.target.value = '';
    }

    processExcelProjectData(excelData) {
        if (!excelData || excelData.length < 2) {
            alert('Excel file appears to be empty or invalid format.');
            return;
        }

        console.log('🔄 Processing project data from Excel...');
        
        // Find header row (look for "Project ID" column)
        let headerRowIndex = -1;
        let projectIdColIndex = -1;
        let projectNameColIndex = -1;
        let approvedColIndex = -1;
        let releaseDateColIndex = -1;

        for (let i = 0; i < excelData.length; i++) {
            const row = excelData[i];
            for (let j = 0; j < row.length; j++) {
                const cellValue = String(row[j] || '').toLowerCase().trim();
                if (cellValue.includes('project') && cellValue.includes('id')) {
                    headerRowIndex = i;
                    projectIdColIndex = j;
                    break;
                }
            }
            if (headerRowIndex !== -1) break;
        }

        if (headerRowIndex === -1) {
            alert('Could not find "Project ID" column in Excel file. Please check the format.');
            return;
        }

        // Find other columns in the header row
        const headerRow = excelData[headerRowIndex];
        for (let j = 0; j < headerRow.length; j++) {
            const cellValue = String(headerRow[j] || '').toLowerCase().trim();
            if (cellValue.includes('project') && cellValue.includes('name')) {
                projectNameColIndex = j;
            } else if (cellValue.includes('approved')) {
                approvedColIndex = j;
            } else if (cellValue.includes('release') && cellValue.includes('date')) {
                releaseDateColIndex = j;
            }
        }

        console.log('📍 Column indices:', {
            projectId: projectIdColIndex,
            projectName: projectNameColIndex,
            approved: approvedColIndex,
            releaseDate: releaseDateColIndex
        });

        // Extract project data
        const newProjects = [];
        for (let i = headerRowIndex + 1; i < excelData.length; i++) {
            const row = excelData[i];
            const projectId = row[projectIdColIndex];
            const projectName = row[projectNameColIndex];
            
            if (projectId && projectName) {
                const approvedHours = approvedColIndex !== -1 ? (parseInt(row[approvedColIndex]) || 0) : 0;
                const rawReleaseDate = releaseDateColIndex !== -1 ? row[releaseDateColIndex] : '';
                
                console.log('📅 Raw release date for', projectId, ':', rawReleaseDate, typeof rawReleaseDate);
                
                newProjects.push({
                    id: String(projectId).trim(),
                    name: String(projectName).trim(),
                    allocatedHours: approvedHours,
                    releaseDate: rawReleaseDate
                });
            }
        }

        if (newProjects.length === 0) {
            alert('No valid project data found in Excel file.');
            return;
        }

        console.log('✅ Extracted projects:', newProjects);
        
        // Update the system with new projects
        this.updateProjectsFromExcel(newProjects);
    }

    updateProjectsFromExcel(newProjects) {
        console.log('🔄 Updating system with new projects...');
        
        // Clear old project data from detailsData
        this.detailsData.forEach(row => {
            // Remove all old project columns
            this.projects.forEach(oldProject => {
                delete row[oldProject.id];
            });
        });

        // Update projects array
        this.projects = newProjects;

        // Add new project columns to detailsData with default values
        this.detailsData.forEach(row => {
            if (!row.isTotal && !row.isApprovedSummary && !row.isAssignedSummary && !row.isRemainingSummary) {
                newProjects.forEach(project => {
                    row[project.id] = 0; // Default allocated hours
                });
                // Recalculate total hours
                this.calculateRowTotal(row);
            }
        });

        // Update the table headers
        this.updateTableHeaders(newProjects);
        
        // Re-render the entire table
        this.renderDetailsTable();
        
        // Show success message
        this.showNotification(`Successfully loaded ${newProjects.length} projects from Excel!`, 'success');
        
        // Auto-save the data to persist the new projects
        this.saveData();
        
        console.log('✅ Project update complete and saved');
    }

    updateTableHeaders(newProjects) {
        const headerRow = document.querySelector('#detailsTable thead tr');
        if (!headerRow) return;

        // Remove all existing project headers
        const existingHeaders = headerRow.querySelectorAll('.project-header');
        existingHeaders.forEach(header => header.remove());

        // Add new project headers with proper styling
        const teamMemberHeader = headerRow.querySelector('th:first-child');
        let insertAfter = teamMemberHeader;

        newProjects.forEach(project => {
            const th = document.createElement('th');
            th.className = 'project-header';
            th.dataset.project = project.id;
            th.innerHTML = `${project.id}<br>${project.name}`;
            
            // Apply only essential styling, let CSS handle the rest
            th.style.cssText = `
                width: 120px;
                min-width: 120px;
                max-width: 120px;
                box-sizing: border-box;
            `;
            
            insertAfter.insertAdjacentElement('afterend', th);
            insertAfter = th;
        });

        // Also update the table's minimum width based on number of columns
        const table = document.querySelector('#detailsTable');
        if (table) {
            const totalColumns = 1 + newProjects.length + 5; // Team Member + Projects + Total + 4 Capacity columns
            const minWidth = (180 + (newProjects.length * 120) + 100 + (4 * 110)); // Calculate based on column widths
            table.style.minWidth = `${minWidth}px`;
        }

        // Re-add event listeners for the new headers
        setTimeout(() => {
            this.addProjectHeaderEditListeners();
        }, 100);
    }

    editProjectHeader(header) {
        if (header.querySelector('input')) return; // Already editing

        const projectId = header.dataset.project;
        const currentContent = header.innerHTML;
        const lines = currentContent.split('<br>');
        const currentProjectId = lines[0];
        const currentProjectName = lines[1] || '';

        // Create editing interface
        const editContainer = document.createElement('div');
        editContainer.className = 'project-header-edit';
        editContainer.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 5px;
            padding: 5px;
            background: white;
            border: 2px solid #2196f3;
            border-radius: 4px;
            min-width: 150px;
        `;

        const projectIdInput = document.createElement('input');
        projectIdInput.type = 'text';
        projectIdInput.value = currentProjectId;
        projectIdInput.placeholder = 'Project ID';
        projectIdInput.style.cssText = `
            border: 1px solid #ddd;
            padding: 4px;
            border-radius: 3px;
            font-size: 12px;
            font-weight: bold;
        `;

        const projectNameInput = document.createElement('input');
        projectNameInput.type = 'text';
        projectNameInput.value = currentProjectName;
        projectNameInput.placeholder = 'Project Name';
        projectNameInput.style.cssText = `
            border: 1px solid #ddd;
            padding: 4px;
            border-radius: 3px;
            font-size: 11px;
        `;

        const buttonContainer = document.createElement('div');
        buttonContainer.style.cssText = `
            display: flex;
            gap: 3px;
            justify-content: center;
        `;

        const saveBtn = document.createElement('button');
        saveBtn.textContent = '✓';
        saveBtn.style.cssText = `
            background: #28a745;
            color: white;
            border: none;
            padding: 3px 6px;
            border-radius: 3px;
            cursor: pointer;
            font-size: 12px;
        `;

        const cancelBtn = document.createElement('button');
        cancelBtn.textContent = '✕';
        cancelBtn.style.cssText = `
            background: #dc3545;
            color: white;
            border: none;
            padding: 3px 6px;
            border-radius: 3px;
            cursor: pointer;
            font-size: 12px;
        `;

        buttonContainer.appendChild(saveBtn);
        buttonContainer.appendChild(cancelBtn);
        editContainer.appendChild(projectIdInput);
        editContainer.appendChild(projectNameInput);
        editContainer.appendChild(buttonContainer);

        // Replace header content
        header.innerHTML = '';
        header.appendChild(editContainer);
        projectIdInput.focus();
        projectIdInput.select();

        // Handle save
        const saveChanges = () => {
            const newProjectId = projectIdInput.value.trim();
            const newProjectName = projectNameInput.value.trim();
            
            if (newProjectId && newProjectName) {
                // Update the project data
                this.updateProjectInfo(projectId, newProjectId, newProjectName);
                
                // Update header display
                header.innerHTML = `${newProjectId}<br>${newProjectName}`;
                header.dataset.project = newProjectId;
                
                // Show success feedback
                header.style.backgroundColor = '#d4edda';
                setTimeout(() => {
                    header.style.backgroundColor = '';
                }, 1000);
                
                console.log(`Updated project: ${projectId} -> ${newProjectId}: ${newProjectName}`);
                
                // Clean up event listeners
                cleanup();
            } else {
                alert('Both Project ID and Project Name are required!');
                return;
            }
        };

        // Handle cancel
        const cancelChanges = () => {
            header.innerHTML = currentContent;
            cleanup();
        };

        // Cleanup function to remove event listeners
        const cleanup = () => {
            document.removeEventListener('keydown', handleEscape);
            // Re-add the header event listeners
            setTimeout(() => {
                this.addProjectHeaderEditListeners();
            }, 100);
        };

        // Event listeners
        saveBtn.addEventListener('click', saveChanges);
        cancelBtn.addEventListener('click', cancelChanges);
        
        projectIdInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                projectNameInput.focus();
            }
        });
        
        projectNameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                saveChanges();
            }
        });

        // Handle escape key
        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                cancelChanges();
                document.removeEventListener('keydown', handleEscape);
            }
        };
        document.addEventListener('keydown', handleEscape);
    }

    updateProjectInfo(oldProjectId, newProjectId, newProjectName) {
        // Update the projects array
        const project = this.projects.find(p => p.id === oldProjectId);
        if (project) {
            project.id = newProjectId;
            project.name = newProjectName;
        }

        // Update detailsData - rename the field if project ID changed
        if (oldProjectId !== newProjectId) {
            this.detailsData.forEach(row => {
                if (row[oldProjectId] !== undefined) {
                    row[newProjectId] = row[oldProjectId];
                    delete row[oldProjectId];
                }
            });
        }

        // Re-render the table to reflect changes
        this.renderDetailsTable();
    }

    generateCapacityColumns(row, isSummaryRow) {
        if (isSummaryRow) {
            // For summary rows, show empty cells or totals
            if (row.isApprovedSummary) {
                return `
                    <td class="capacity-cell summary-cell">-</td>
                    <td class="capacity-cell summary-cell">${this.workingDaysInMonth * 8 * this.getActiveTeamMemberCount()}h</td>
                    <td class="capacity-cell summary-cell">-</td>
                    <td class="capacity-cell summary-cell">-</td>
                `;
            } else {
                return `
                    <td class="capacity-cell summary-cell">-</td>
                    <td class="capacity-cell summary-cell">-</td>
                    <td class="capacity-cell summary-cell">-</td>
                    <td class="capacity-cell summary-cell">-</td>
                `;
            }
        } else {
            // For team member rows, show capacity information
            const capacity = this.getMemberCapacityStatus(row.teamMember);
            const ptoClass = capacity.ptoDays > 0 ? 'has-pto' : '';
            const utilizationClass = capacity.status;
            
            return `
                <td class="capacity-cell pto-cell ${ptoClass} editable" data-member="${row.teamMember}" data-type="pto">${capacity.ptoDays}</td>
                <td class="capacity-cell required-cell">${capacity.required}h</td>
                <td class="capacity-cell available-cell ${capacity.available < 0 ? 'negative' : ''}">${capacity.available}h</td>
                <td class="capacity-cell utilization-cell ${utilizationClass}">${capacity.utilization}%</td>
            `;
        }
    }

    getActiveTeamMemberCount() {
        return this.detailsData.filter(row => 
            !row.isTotal && !row.isApprovedSummary && !row.isAssignedSummary && !row.isRemainingSummary
        ).length;
    }

    renderProjectsView() {
        this.renderProjectCards();
        this.renderAssignmentsTable();
        this.populateProjectFilter();
    }

    populateProjectFilter() {
        const teamFilter = document.getElementById('teamFilter');
        const memberFilter = document.getElementById('memberFilter');
        
        if (teamFilter) {
            teamFilter.innerHTML = '<option value="">All Teams</option>';
            // Add team options if needed
        }
        
        if (memberFilter) {
            memberFilter.innerHTML = '<option value="">All Team Members</option>';
            this.detailsData.forEach(row => {
                // Filter out all summary rows
                if (row.isTotal || row.isApprovedSummary || row.isAssignedSummary || row.isRemainingSummary) return;
                const option = document.createElement('option');
                option.value = row.teamMember;
                option.textContent = row.teamMember;
                memberFilter.appendChild(option);
            });
        }
    }

    renderProjectCards() {
        const container = document.querySelector('.projects-grid');
        container.innerHTML = '';

        this.projects.forEach(project => {
            const projectData = this.getProjectData(project.id);
            const allocatedHours = project.allocatedHours || 0;
            const assignedHours = projectData.totalHours;
            const remainingHours = allocatedHours - assignedHours;
            const utilizationPercent = allocatedHours > 0 ? Math.round((assignedHours / allocatedHours) * 100) : 0;
            
            // Determine status based on allocation
            let statusClass = 'normal';
            let statusText = 'On Track';
            if (remainingHours < 0) {
                statusClass = 'over-allocated';
                statusText = 'Over Allocated';
            } else if (remainingHours > allocatedHours * 0.5) {
                statusClass = 'under-allocated';
                statusText = 'Under Allocated';
            }
            
            const card = document.createElement('div');
            card.className = `project-card allocation-${statusClass}`;
            
            card.innerHTML = `
                <div class="project-card-header">
                    <h4>${project.id}</h4>
                    <span class="project-status ${statusClass}">${statusText}</span>
                </div>
                <div class="project-card-body">
                    <h5>${project.name}</h5>
                    <div class="allocation-summary">
                        <div class="allocation-bar">
                            <div class="allocation-fill" style="width: ${Math.min(utilizationPercent, 100)}%"></div>
                        </div>
                        <div class="allocation-text">${utilizationPercent}% allocated</div>
                    </div>
                    <div class="project-stats">
                        <div class="stat">
                            <span class="stat-label">Total Approved:</span>
                            <span class="stat-value approved-hours">${allocatedHours}h</span>
                        </div>
                        <div class="stat">
                            <span class="stat-label">Total Assigned:</span>
                            <span class="stat-value assigned-hours">${assignedHours}h</span>
                        </div>
                        <div class="stat">
                            <span class="stat-label">Remaining:</span>
                            <span class="stat-value remaining-hours ${remainingHours < 0 ? 'negative' : ''}">${remainingHours}h</span>
                        </div>
                        <div class="stat">
                            <span class="stat-label">Team Members:</span>
                            <span class="stat-value">${projectData.memberCount}</span>
                        </div>
                    </div>
                    <div class="team-members-list">
                        <h6>Team Assignments:</h6>
                        ${projectData.members.map(member => 
                            `<div class="member-assignment">
                                <span class="member-name">${member.name}</span>
                                <span class="member-hours">${member.hours}h</span>
                            </div>`
                        ).join('')}
                    </div>
                </div>
            `;
            
            container.appendChild(card);
        });
    }

    getProjectData(projectId) {
        const members = [];
        let totalHours = 0;
        
        this.detailsData.forEach(row => {
            if (row.isTotal) return; // Skip total row
            
            const hours = row[projectId] || 0;
            if (hours > 0) {
                members.push({
                    name: row.teamMember,
                    hours: hours
                });
                totalHours += hours;
            }
        });
        
        const memberCount = members.length;
        const avgHours = memberCount > 0 ? Math.round(totalHours / memberCount) : 0;
        
        return {
            totalHours,
            memberCount,
            avgHours,
            members: members.sort((a, b) => b.hours - a.hours) // Sort by hours descending
        };
    }

    renderAssignmentsTable() {
        const tbody = document.getElementById('assignmentsTableBody');
        tbody.innerHTML = '';

        this.projects.forEach(project => {
            const projectData = this.getProjectData(project.id);
            const tr = document.createElement('tr');
            
            let status = 'Active';
            if (projectData.totalHours === 0) status = 'Not Assigned';
            else if (projectData.totalHours > 200) status = 'High Load';
            else if (projectData.totalHours < 50) status = 'Low Load';
            
            tr.innerHTML = `
                <td class="project-id">${project.id}</td>
                <td class="project-name">${project.name}</td>
                <td class="project-total-hours">${projectData.totalHours}</td>
                <td class="project-member-count">${projectData.memberCount}</td>
                <td class="project-avg-hours">${projectData.avgHours}</td>
                <td class="project-status status-${status.toLowerCase().replace(' ', '-')}">${status}</td>
            `;
            
            tbody.appendChild(tr);
        });
    }

    populateProjectFilter() {
        const select = document.getElementById('projectFilter');
        select.innerHTML = '<option value="">All Projects</option>';
        
        this.projects.forEach(project => {
            const option = document.createElement('option');
            option.value = project.id;
            option.textContent = `${project.id} - ${project.name}`;
            select.appendChild(option);
        });
    }

    renderMembersView() {
        this.renderMemberCards();
        this.renderMembersTable();
        this.populateMemberFilter();
        this.renderWorkloadChart();
    }

    renderMemberCards() {
        const container = document.querySelector('.members-grid');
        container.innerHTML = '';

        this.detailsData.forEach(row => {
            if (row.isTotal) return; // Skip total row
            
            const memberData = this.getMemberData(row);
            const card = document.createElement('div');
            card.className = `member-card workload-${memberData.workloadStatus.toLowerCase().replace(' ', '-')}`;
            
            card.innerHTML = `
                <div class="member-card-header">
                    <div class="member-info">
                        <h4>${row.teamMember}</h4>
                        <span class="member-total-hours">${row.totalHours}h</span>
                    </div>
                    <div class="workload-indicator ${memberData.workloadStatus.toLowerCase().replace(' ', '-')}">
                        ${memberData.workloadStatus}
                    </div>
                </div>
                <div class="member-card-body">
                    <div class="member-stats">
                        <div class="stat">
                            <span class="stat-label">Projects:</span>
                            <span class="stat-value">${memberData.projectCount}</span>
                        </div>
                        <div class="stat">
                            <span class="stat-label">Avg/Project:</span>
                            <span class="stat-value">${memberData.avgHours}h</span>
                        </div>
                        <div class="stat">
                            <span class="stat-label">Utilization:</span>
                            <span class="stat-value">${memberData.utilization}%</span>
                        </div>
                    </div>
                    <div class="top-project">
                        <strong>Top Project:</strong> ${memberData.topProject.name} (${memberData.topProject.hours}h)
                    </div>
                    <div class="project-breakdown">
                        <h6>Project Assignments:</h6>
                        ${memberData.projects.map(proj => {
                            const project = this.projects.find(p => p.id === proj.id);
                            const allocatedHours = project ? project.allocatedHours : 0;
                            const projectData = this.getProjectData(proj.id);
                            const totalAssigned = projectData.totalHours;
                            const remainingInProject = allocatedHours - totalAssigned;
                            
                            return `<div class="project-item">
                                <div class="project-info">
                                    <span class="project-name">${proj.name}</span>
                                    <span class="project-hours">${proj.hours}h</span>
                                </div>
                                <div class="project-allocation-info">
                                    <small>Project: ${totalAssigned}h/${allocatedHours}h (${remainingInProject}h remaining)</small>
                                </div>
                                <div class="project-bar">
                                    <div class="project-fill" style="width: ${(proj.hours / row.totalHours) * 100}%"></div>
                                </div>
                            </div>`;
                        }).join('')}
                    </div>
                </div>
            `;
            
            container.appendChild(card);
        });
    }

    getMemberData(memberRow) {
        const projects = [];
        let totalHours = memberRow.totalHours;
        
        // Get all projects for this member
        this.projects.forEach(project => {
            const hours = memberRow[project.id] || 0;
            if (hours > 0) {
                projects.push({
                    id: project.id,
                    name: project.name,
                    hours: hours
                });
            }
        });
        
        // Sort projects by hours descending
        projects.sort((a, b) => b.hours - a.hours);
        
        const projectCount = projects.length;
        const avgHours = projectCount > 0 ? Math.round(totalHours / projectCount) : 0;
        const topProject = projects[0] || { name: 'None', hours: 0 };
        
        // Determine workload status
        let workloadStatus = 'Normal Load';
        if (totalHours < 100) workloadStatus = 'Under-loaded';
        else if (totalHours > 160) workloadStatus = 'Over-loaded';
        
        // Calculate utilization (assuming 160h is 100% utilization)
        const utilization = Math.round((totalHours / 160) * 100);
        
        return {
            projects,
            projectCount,
            avgHours,
            topProject,
            workloadStatus,
            utilization
        };
    }

    renderMembersTable() {
        const tbody = document.getElementById('membersTableBody');
        tbody.innerHTML = '';

        this.detailsData.forEach(row => {
            if (row.isTotal) return; // Skip total row
            
            const memberData = this.getMemberData(row);
            const tr = document.createElement('tr');
            
            tr.innerHTML = `
                <td class="member-name-cell">${row.teamMember}</td>
                <td class="member-hours-cell">${row.totalHours}</td>
                <td class="member-projects-cell">${memberData.projectCount}</td>
                <td class="member-avg-cell">${memberData.avgHours}</td>
                <td class="member-status-cell status-${memberData.workloadStatus.toLowerCase().replace(' ', '-')}">${memberData.workloadStatus}</td>
                <td class="member-top-project-cell">${memberData.topProject.name} (${memberData.topProject.hours}h)</td>
                <td class="member-utilization-cell">${memberData.utilization}%</td>
            `;
            
            tbody.appendChild(tr);
        });
    }

    populateMemberFilter() {
        const select = document.getElementById('memberFilter');
        select.innerHTML = '<option value="">All Team Members</option>';
        
        this.detailsData.forEach(row => {
            if (row.isTotal) return;
            const option = document.createElement('option');
            option.value = row.teamMember;
            option.textContent = row.teamMember;
            select.appendChild(option);
        });
    }

    renderWorkloadChart() {
        const canvas = document.getElementById('workloadChart');
        const ctx = canvas.getContext('2d');
        
        // Simple bar chart for workload distribution
        const members = this.detailsData.filter(row => !row.isTotal);
        const maxHours = Math.max(...members.map(m => m.totalHours));
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        const barWidth = canvas.width / members.length - 10;
        const maxBarHeight = canvas.height - 40;
        
        members.forEach((member, index) => {
            const barHeight = (member.totalHours / maxHours) * maxBarHeight;
            const x = index * (barWidth + 10) + 5;
            const y = canvas.height - barHeight - 20;
            
            // Determine color based on workload
            let color = '#3498db'; // Normal
            if (member.totalHours < 100) color = '#f39c12'; // Under-loaded
            else if (member.totalHours > 160) color = '#e74c3c'; // Over-loaded
            
            // Draw bar
            ctx.fillStyle = color;
            ctx.fillRect(x, y, barWidth, barHeight);
            
            // Draw hours text
            ctx.fillStyle = '#2c3e50';
            ctx.font = '10px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(member.totalHours + 'h', x + barWidth/2, y - 5);
            
            // Draw member name (abbreviated)
            const shortName = member.teamMember.split(',')[0];
            ctx.save();
            ctx.translate(x + barWidth/2, canvas.height - 5);
            ctx.rotate(-Math.PI/4);
            ctx.textAlign = 'right';
            ctx.fillText(shortName, 0, 0);
            ctx.restore();
        });
    }

    editCell(cell) {
        if (cell.querySelector('input')) return; // Already editing

        const currentValue = cell.textContent;
        const input = document.createElement('input');
        input.type = cell.dataset.field && cell.dataset.field.includes('Date') ? 'date' : 'text';
        input.value = currentValue;
        input.className = 'cell-input';

        input.addEventListener('blur', () => {
            this.saveCell(cell, input.value);
        });

        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.saveCell(cell, input.value);
            }
        });

        cell.innerHTML = '';
        cell.appendChild(input);
        input.focus();
    }

    saveCell(cell, newValue) {
        const id = parseInt(cell.dataset.id);
        const field = cell.dataset.field;
        const cellType = cell.dataset.type;
        const isDetailsTable = cell.classList.contains('project-cell');
        const isApprovedCell = cell.classList.contains('approved-cell');
        const isPTOCell = cell.classList.contains('pto-cell') && cellType === 'pto';

        if (isPTOCell) {
            // Handle PTO editing
            const memberName = cell.dataset.member;
            this.updateMemberPTO(memberName, newValue);
            cell.textContent = newValue;
        } else if (isApprovedCell) {
            // Handle approved hours editing
            this.updateProjectAllocatedHours(field, newValue);
            cell.textContent = newValue;
        } else if (isDetailsTable) {
            const row = this.detailsData.find(r => r.id === id);
            if (row) {
                row[field] = newValue ? parseInt(newValue) || 0 : 0;
                this.calculateRowTotal(row);
                this.calculateColumnTotals();
                // Refresh the entire details table to show updated totals
                this.renderDetailsTable();
                // Refresh other views that depend on this data
                this.renderProjectsView();
                this.renderMembersView();
            }
        } else {
            const row = this.summaryData.find(r => r.id === id);
            if (row) {
                row[field] = newValue;
                this.calculateSummaryRow(row);
                // Refresh summary table
                this.renderSummaryTable();
            }
        }

        this.updateStats();
        this.syncData();
        console.log('Cell updated and all views refreshed');
    }

    updateProjectHours(cell) {
        const id = parseInt(cell.dataset.id);
        const row = this.detailsData.find(r => r.id === id);
        if (row) {
            this.calculateRowTotal(row);
            this.renderDetailsTable();
        }
    }

    calculateRowTotal(row) {
        const projectFields = ['PRJ2377498', 'PRJ2097108', 'PRJ2479932', 'PRJ2100926', 'PRJ2444765', 'PRJ2100948', 'PRJ1781007', 'PRJ2377498-2', 'PRJ1692397'];
        row.totalHours = projectFields.reduce((sum, field) => sum + (row[field] || 0), 0);
    }

    calculateColumnTotals() {
        const projectFields = ['PRJ2377498', 'PRJ2097108', 'PRJ2479932', 'PRJ2100926', 'PRJ2444765', 'PRJ2100948', 'PRJ1781007', 'PRJ2377498-2', 'PRJ1692397'];
        
        // Find or create the totals row
        let totalsRow = this.detailsData.find(row => row.isTotal);
        if (!totalsRow) {
            totalsRow = {
                id: 'totals',
                teamMember: 'TOTAL',
                isTotal: true,
                totalHours: 0
            };
            // Initialize all project fields
            projectFields.forEach(field => {
                totalsRow[field] = 0;
            });
            this.detailsData.push(totalsRow);
        }

        // Calculate column totals (exclude all summary rows)
        projectFields.forEach(field => {
            totalsRow[field] = this.detailsData
                .filter(row => !row.isTotal && !row.isApprovedSummary && !row.isAssignedSummary && !row.isRemainingSummary)
                .reduce((sum, row) => sum + (row[field] || 0), 0);
        });

        // Calculate total hours for the totals row
        totalsRow.totalHours = projectFields.reduce((sum, field) => sum + (totalsRow[field] || 0), 0);
        
        // Add manager summary rows
        this.addManagerSummaryRows();
        
        console.log('Column totals calculated:', totalsRow);
    }

    addManagerSummaryRows() {
        const projectFields = ['PRJ2377498', 'PRJ2097108', 'PRJ2479932', 'PRJ2100926', 'PRJ2444765', 'PRJ2100948', 'PRJ1781007', 'PRJ2377498-2', 'PRJ1692397'];
        
        // Remove existing summary rows if they exist
        this.detailsData = this.detailsData.filter(row => 
            !row.isApprovedSummary && !row.isAssignedSummary && !row.isRemainingSummary
        );

        // Calculate approved hours row
        const approvedSummaryRow = {
            id: 'approved-summary',
            teamMember: 'APPROVED HOURS',
            isApprovedSummary: true,
            totalHours: this.getTotalApprovedHours()
        };
        projectFields.forEach(field => {
            approvedSummaryRow[field] = this.getProjectAllocatedHours(field);
        });

        // Calculate assigned hours row (recalculate to ensure accuracy)
        const assignedSummaryRow = {
            id: 'assigned-summary',
            teamMember: 'ASSIGNED HOURS',
            isAssignedSummary: true,
            totalHours: 0
        };
        
        // Calculate assigned hours by summing only actual team member rows
        projectFields.forEach(field => {
            assignedSummaryRow[field] = this.detailsData
                .filter(row => !row.isTotal && !row.isApprovedSummary && !row.isAssignedSummary && !row.isRemainingSummary)
                .reduce((sum, row) => sum + (row[field] || 0), 0);
        });
        
        // Calculate total assigned hours
        assignedSummaryRow.totalHours = projectFields.reduce((sum, field) => sum + (assignedSummaryRow[field] || 0), 0);

        // Calculate remaining hours row
        const remainingSummaryRow = {
            id: 'remaining-summary',
            teamMember: 'REMAINING HOURS',
            isRemainingSummary: true,
            totalHours: approvedSummaryRow.totalHours - assignedSummaryRow.totalHours
        };
        projectFields.forEach(field => {
            const approved = approvedSummaryRow[field] || 0;
            const assigned = assignedSummaryRow[field] || 0;
            remainingSummaryRow[field] = approved - assigned;
        });

        // Add summary rows to data
        this.detailsData.push(approvedSummaryRow);
        this.detailsData.push(assignedSummaryRow);
        this.detailsData.push(remainingSummaryRow);
    }


    getProjectAllocatedHours(projectId) {
        const project = this.projects.find(p => p.id === projectId);
        return project ? project.allocatedHours : 0;
    }

    getTotalApprovedHours() {
        return this.projects.reduce((sum, project) => sum + (project.allocatedHours || 0), 0);
    }

    updateProjectAllocatedHours(projectId, newHours) {
        const project = this.projects.find(p => p.id === projectId);
        if (project) {
            project.allocatedHours = parseInt(newHours) || 0;
            console.log(`Updated ${projectId} allocated hours to ${project.allocatedHours}`);
            
            // Refresh all views that depend on allocation data
            this.renderProjectsView();
            this.renderMembersView();
            this.renderDetailsTable(); // Refresh to update totals
        }
    }

    getMemberRequiredHours(memberName) {
        const ptoDays = this.memberPTO[memberName] || 0;
        const availableDays = this.workingDaysInMonth - ptoDays;
        return availableDays * 8; // 8 hours per day
    }

    getMemberAssignedHours(memberName) {
        const memberRow = this.detailsData.find(row => 
            row.teamMember === memberName && 
            !row.isTotal && !row.isApprovedSummary && !row.isAssignedSummary && !row.isRemainingSummary
        );
        return memberRow ? memberRow.totalHours : 0;
    }

    getMemberCapacityStatus(memberName) {
        const required = this.getMemberRequiredHours(memberName);
        const assigned = this.getMemberAssignedHours(memberName);
        const utilization = required > 0 ? Math.round((assigned / required) * 100) : 0;
        
        let status = 'normal';
        if (assigned > required) {
            status = 'over-allocated';
        } else if (assigned < required * 0.8) {
            status = 'under-utilized';
        }
        
        return {
            required,
            assigned,
            available: required - assigned,
            utilization,
            status,
            ptoDays: this.memberPTO[memberName] || 0
        };
    }

    updateWorkingDays(days) {
        this.workingDaysInMonth = parseInt(days) || 22;
        this.renderDetailsTable();
        this.renderMembersView();
        console.log(`Updated working days to ${this.workingDaysInMonth}`);
    }

    updateMemberPTO(memberName, ptoDays) {
        this.memberPTO[memberName] = parseInt(ptoDays) || 0;
        
        // Save PTO data immediately
        localStorage.setItem('memberPTO', JSON.stringify(this.memberPTO));
        
        this.renderDetailsTable();
        this.renderMembersView();
        console.log(`Updated PTO for ${memberName} to ${ptoDays} days`);
        console.log('💾 PTO data saved immediately:', this.memberPTO);
    }

    calculateSummaryRow(row) {
        // Calculate remaining hours
        row.remaining = row.hoursToAllocate - row.used;
        
        // Calculate days based on hours (assuming 8 hours per day)
        row.days = parseFloat((row.hrs / 8).toFixed(1));
    }

    updateStats() {
        const totalHours = this.detailsData.reduce((sum, row) => sum + (row.totalHours || 0), 0);
        const totalAllocated = this.summaryData.reduce((sum, row) => sum + (row.hoursToAllocate || 0), 0);
        const totalUsed = this.summaryData.reduce((sum, row) => sum + (row.used || 0), 0);
        const remainingHours = totalAllocated - totalUsed;
        const utilization = totalAllocated > 0 ? Math.round((totalUsed / totalAllocated) * 100) : 0;

        document.getElementById('totalHours').textContent = totalHours;
        document.getElementById('remainingHours').textContent = remainingHours;
        document.getElementById('utilization').textContent = utilization + '%';
    }

    syncData() {
        // Sync data between summary and details tables
        // This would implement the logic to update summary based on details changes
        console.log('Syncing data between tables...');
    }

    addNewResource() {
        const newId = Math.max(...this.summaryData.map(r => r.id)) + 1;
        const newResource = {
            id: newId,
            team: 'WF',
            projectName: '',
            projectId: '',
            resourceName: '',
            anthemId: '',
            hoursToAllocate: 0,
            startDate: '',
            endDate: '',
            days: 0,
            hrs: 0,
            used: 0,
            remaining: 0,
            assignedTotal: 0,
            usedTotal: 0,
            week1: 0,
            week2: 0,
            week3: 0,
            week4: 0,
            week5: 0
        };

        this.summaryData.push(newResource);
        this.renderSummaryTable();
    }

    addNewMember() {
        const newId = Math.max(...this.detailsData.map(r => r.id)) + 1;
        const newMember = {
            id: newId,
            teamMember: 'New Team Member',
            PRJ2377498: 0,
            PRJ2097108: 0,
            PRJ2479932: 0,
            PRJ2100926: 0,
            PRJ2444765: 0,
            PRJ2100948: 0,
            PRJ1781007: 0,
            'PRJ2377498-2': 0,
            PRJ1692397: 0,
            totalHours: 0
        };

        this.detailsData.push(newMember);
        this.renderDetailsTable();
    }

    deleteRow(table, id) {
        if (confirm('Are you sure you want to delete this row?')) {
            if (table === 'summary') {
                this.summaryData = this.summaryData.filter(r => r.id !== id);
                this.renderSummaryTable();
            } else {
                this.detailsData = this.detailsData.filter(r => r.id !== id);
                this.renderDetailsTable();
            }
            this.updateStats();
        }
    }

    filterDetailsTable(searchTerm) {
        const rows = document.querySelectorAll('#detailsTableBody tr');
        rows.forEach(row => {
            const teamMember = row.querySelector('.team-member').textContent.toLowerCase();
            const isVisible = teamMember.includes(searchTerm.toLowerCase());
            row.style.display = isVisible ? '' : 'none';
        });
    }

    filterProjectsView(projectId) {
        const cards = document.querySelectorAll('.project-card');
        const rows = document.querySelectorAll('#assignmentsTableBody tr');
        
        if (!projectId) {
            // Show all
            cards.forEach(card => card.style.display = 'block');
            rows.forEach(row => row.style.display = '');
        } else {
            // Filter by project
            cards.forEach(card => {
                const cardProjectId = card.querySelector('h4').textContent;
                card.style.display = cardProjectId === projectId ? 'block' : 'none';
            });
            
            rows.forEach(row => {
                const rowProjectId = row.querySelector('.project-id').textContent;
                row.style.display = rowProjectId === projectId ? '' : 'none';
            });
        }
    }

    searchProjectMembers(searchTerm) {
        const memberAssignments = document.querySelectorAll('.member-assignment');
        memberAssignments.forEach(assignment => {
            const memberName = assignment.querySelector('.member-name').textContent.toLowerCase();
            const isVisible = memberName.includes(searchTerm.toLowerCase());
            assignment.style.display = isVisible ? 'flex' : 'none';
        });
    }

    filterMembersView(memberName) {
        const cards = document.querySelectorAll('.member-card');
        const rows = document.querySelectorAll('#membersTableBody tr');
        
        if (!memberName) {
            // Show all
            cards.forEach(card => card.style.display = 'block');
            rows.forEach(row => row.style.display = '');
        } else {
            // Filter by member
            cards.forEach(card => {
                const cardMemberName = card.querySelector('h4').textContent;
                card.style.display = cardMemberName === memberName ? 'block' : 'none';
            });
            
            rows.forEach(row => {
                const rowMemberName = row.querySelector('.member-name-cell').textContent;
                row.style.display = rowMemberName === memberName ? '' : 'none';
            });
        }
    }

    filterByWorkload(workloadType) {
        const cards = document.querySelectorAll('.member-card');
        const rows = document.querySelectorAll('#membersTableBody tr');
        
        if (!workloadType) {
            // Show all
            cards.forEach(card => card.style.display = 'block');
            rows.forEach(row => row.style.display = '');
        } else {
            // Filter by workload
            cards.forEach(card => {
                const hasWorkloadClass = card.classList.contains(`workload-${workloadType}`);
                card.style.display = hasWorkloadClass ? 'block' : 'none';
            });
            
            rows.forEach(row => {
                const statusCell = row.querySelector('.member-status-cell');
                const statusClass = statusCell.className;
                let showRow = false;
                
                if (workloadType === 'underloaded' && statusClass.includes('under-loaded')) showRow = true;
                else if (workloadType === 'normal' && statusClass.includes('normal-load')) showRow = true;
                else if (workloadType === 'overloaded' && statusClass.includes('over-loaded')) showRow = true;
                
                row.style.display = showRow ? '' : 'none';
            });
        }
    }

    // Weekly Entry Methods
    getCurrentWeek() {
        const now = new Date();
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay() + 6); // Start from Saturday
        return startOfWeek;
    }

    formatWeekDisplay(date) {
        const startDate = new Date(date);
        const endDate = new Date(date);
        endDate.setDate(startDate.getDate() + 6);
        
        const options = { month: 'short', day: 'numeric' };
        const startStr = startDate.toLocaleDateString('en-US', options);
        const endStr = endDate.toLocaleDateString('en-US', options);
        const year = startDate.getFullYear();
        
        return `Week of ${startStr} - ${endStr}, ${year}`;
    }

    renderWeeklyView() {
        this.populateMemberSelect();
        this.updateWeekDisplay();
        this.renderWeeklyTimesheet();
    }

    populateMemberSelect() {
        const select = document.getElementById('memberSelect');
        if (!select) return;
        
        select.innerHTML = '<option value="">Select Team Member</option>';
        
        this.detailsData.forEach(row => {
            // Filter out all summary rows
            if (row.isTotal || row.isApprovedSummary || row.isAssignedSummary || row.isRemainingSummary) return;
            const option = document.createElement('option');
            option.value = row.teamMember;
            option.textContent = row.teamMember;
            select.appendChild(option);
        });
    }

    updateWeekDisplay() {
        const weekDisplay = document.getElementById('currentWeek');
        weekDisplay.textContent = this.formatWeekDisplay(this.currentWeek);
        
        // Update day headers
        const dayHeaders = document.querySelectorAll('.day-column');
        const days = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
        
        dayHeaders.forEach((header, index) => {
            const date = new Date(this.currentWeek);
            date.setDate(this.currentWeek.getDate() + index);
            header.textContent = `${days[index]} ${date.getDate()}`;
        });
    }

    navigateWeek(direction) {
        this.currentWeek.setDate(this.currentWeek.getDate() + (direction * 7));
        this.updateWeekDisplay();
        this.renderWeeklyTimesheet();
    }

    renderWeeklyTimesheet() {
        if (!this.selectedMember) {
            document.getElementById('weeklyTimesheetBody').innerHTML = 
                '<tr><td colspan="8" class="no-member-selected">Please select a team member to view timesheet</td></tr>';
            this.updateWeeklySummary(0, 0, 0);
            return;
        }

        const memberData = this.detailsData.find(row => row.teamMember === this.selectedMember);
        if (!memberData) return;

        const tbody = document.getElementById('weeklyTimesheetBody');
        tbody.innerHTML = '';

        // Get member's projects
        const memberProjects = [];
        this.projects.forEach(project => {
            const hours = memberData[project.id] || 0;
            if (hours > 0) {
                memberProjects.push({
                    id: project.id,
                    name: project.name,
                    totalHours: hours
                });
            }
        });

        // Render project rows
        memberProjects.forEach(project => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td class="project-name-cell">${project.name}</td>
                <td><input type="number" class="time-input" data-project="${project.id}" data-day="sat" min="0" max="24" step="0.5" value="0"></td>
                <td><input type="number" class="time-input" data-project="${project.id}" data-day="sun" min="0" max="24" step="0.5" value="0"></td>
                <td><input type="number" class="time-input" data-project="${project.id}" data-day="mon" min="0" max="24" step="0.5" value="0"></td>
                <td><input type="number" class="time-input" data-project="${project.id}" data-day="tue" min="0" max="24" step="0.5" value="0"></td>
                <td><input type="number" class="time-input" data-project="${project.id}" data-day="wed" min="0" max="24" step="0.5" value="0"></td>
                <td><input type="number" class="time-input" data-project="${project.id}" data-day="thu" min="0" max="24" step="0.5" value="0"></td>
                <td><input type="number" class="time-input" data-project="${project.id}" data-day="fri" min="0" max="24" step="0.5" value="0"></td>
                <td class="project-total">0</td>
            `;
            tbody.appendChild(tr);
        });

        // Bind input events for real-time calculation
        document.querySelectorAll('.time-input').forEach(input => {
            input.addEventListener('input', () => {
                this.calculateWeeklyTotals();
            });
        });

        this.calculateWeeklyTotals();
        this.renderMemberProjectsList(memberProjects);
    }

    renderMemberProjectsList(projects) {
        const container = document.getElementById('memberProjectsList');
        container.innerHTML = '';

        projects.forEach(project => {
            const projectCard = document.createElement('div');
            projectCard.className = 'member-project-card';
            projectCard.innerHTML = `
                <div class="project-header">
                    <h5>${project.id}</h5>
                    <span class="allocated-hours">${project.totalHours}h allocated</span>
                </div>
                <p class="project-description">${project.name}</p>
            `;
            container.appendChild(projectCard);
        });
    }

    calculateWeeklyTotals() {
        const days = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];
        const dailyTotals = {};
        let weekTotal = 0;
        let activeProjects = 0;
        const projectTotals = {};

        // Initialize daily totals
        days.forEach(day => dailyTotals[day] = 0);

        // Calculate project totals and daily totals
        document.querySelectorAll('#weeklyTimesheetBody tr').forEach(row => {
            let projectTotal = 0;
            let hasHours = false;
            const projectId = row.querySelector('.time-input').dataset.project;

            days.forEach(day => {
                const input = row.querySelector(`[data-day="${day}"]`);
                const value = parseFloat(input.value) || 0;
                dailyTotals[day] += value;
                projectTotal += value;
                if (value > 0) hasHours = true;
            });

            if (hasHours) activeProjects++;
            
            // Store project total for allocation checking
            projectTotals[projectId] = projectTotal;
            
            // Update project total display
            const totalCell = row.querySelector('.project-total');
            totalCell.textContent = projectTotal.toFixed(1);
            
            // Check if project exceeds allocation and style accordingly
            this.checkProjectAllocation(projectId, projectTotal, totalCell);
            
            weekTotal += projectTotal;
        });

        // Update daily total displays
        days.forEach(day => {
            document.getElementById(`${day}-total`).textContent = dailyTotals[day].toFixed(1);
        });

        document.getElementById('week-total').textContent = weekTotal.toFixed(1);

        // Update project cards with remaining hours
        this.updateProjectCardsWithUsage(projectTotals);

        // Update summary
        const avgDaily = weekTotal / 7;
        this.updateWeeklySummary(weekTotal, avgDaily, activeProjects);
    }

    checkProjectAllocation(projectId, usedHours, totalCell) {
        if (!this.selectedMember) return;

        const memberData = this.detailsData.find(row => row.teamMember === this.selectedMember);
        if (!memberData) return;

        const allocatedHours = memberData[projectId] || 0;
        const remainingHours = allocatedHours - usedHours;

        // Remove previous styling
        totalCell.classList.remove('over-allocated', 'near-limit', 'within-limit');

        if (usedHours > allocatedHours) {
            // Over-allocated
            totalCell.classList.add('over-allocated');
            this.showAllocationWarning(projectId, usedHours, allocatedHours);
        } else if (remainingHours <= allocatedHours * 0.1) {
            // Near limit (within 10% of allocation)
            totalCell.classList.add('near-limit');
        } else {
            // Within limit
            totalCell.classList.add('within-limit');
        }
    }

    showAllocationWarning(projectId, usedHours, allocatedHours) {
        const overageHours = usedHours - allocatedHours;
        const projectName = this.projects.find(p => p.id === projectId)?.name || projectId;
        
        // Create or update warning popup
        let popup = document.getElementById('allocationWarning');
        if (!popup) {
            popup = document.createElement('div');
            popup.id = 'allocationWarning';
            popup.className = 'allocation-warning-popup';
            document.body.appendChild(popup);
        }

        popup.innerHTML = `
            <div class="warning-content">
                <div class="warning-header">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>Hours Exceeded!</h3>
                </div>
                <div class="warning-body">
                    <p><strong>Project:</strong> ${projectName}</p>
                    <p><strong>Allocated Hours:</strong> ${allocatedHours}h</p>
                    <p><strong>Hours Entered:</strong> ${usedHours.toFixed(1)}h</p>
                    <p><strong>Overage:</strong> <span class="overage">${overageHours.toFixed(1)}h</span></p>
                </div>
                <div class="warning-actions">
                    <button class="btn btn-primary" onclick="this.parentElement.parentElement.parentElement.style.display='none'">
                        I Understand
                    </button>
                </div>
            </div>
        `;

        popup.style.display = 'flex';

        // Auto-hide after 5 seconds
        setTimeout(() => {
            if (popup.style.display === 'flex') {
                popup.style.display = 'none';
            }
        }, 5000);
    }

    updateProjectCardsWithUsage(projectTotals) {
        if (!this.selectedMember) return;

        const memberData = this.detailsData.find(row => row.teamMember === this.selectedMember);
        if (!memberData) return;

        // Update each project card
        document.querySelectorAll('.member-project-card').forEach(card => {
            const projectId = card.querySelector('h5').textContent;
            const allocatedHours = memberData[projectId] || 0;
            const usedHours = projectTotals[projectId] || 0;
            const remainingHours = Math.max(0, allocatedHours - usedHours);

            // Update the allocated hours display to show remaining
            const allocatedSpan = card.querySelector('.allocated-hours');
            if (allocatedSpan) {
                const percentage = allocatedHours > 0 ? ((usedHours / allocatedHours) * 100) : 0;
                
                if (usedHours > allocatedHours) {
                    allocatedSpan.textContent = `${remainingHours.toFixed(1)}h over limit`;
                    allocatedSpan.className = 'allocated-hours over-allocated';
                } else if (remainingHours <= allocatedHours * 0.1 && allocatedHours > 0) {
                    allocatedSpan.textContent = `${remainingHours.toFixed(1)}h remaining`;
                    allocatedSpan.className = 'allocated-hours near-limit';
                } else {
                    allocatedSpan.textContent = `${remainingHours.toFixed(1)}h remaining`;
                    allocatedSpan.className = 'allocated-hours within-limit';
                }

                // Add usage information
                let usageInfo = card.querySelector('.usage-info');
                if (!usageInfo) {
                    usageInfo = document.createElement('div');
                    usageInfo.className = 'usage-info';
                    card.querySelector('.project-header').appendChild(usageInfo);
                }
                usageInfo.innerHTML = `${usedHours.toFixed(1)}h / ${allocatedHours}h (${percentage.toFixed(0)}%)`;
            }
        });
    }

    updateWeeklySummary(totalHours, avgDaily, activeProjects) {
        document.getElementById('weeklyTotalHours').textContent = totalHours.toFixed(1);
        document.getElementById('averageDailyHours').textContent = avgDaily.toFixed(1);
        document.getElementById('activeProjects').textContent = activeProjects;
    }

    saveWeeklyTimesheet() {
        if (!this.selectedMember) {
            alert('Please select a team member first.');
            return;
        }

        const weekKey = this.currentWeek.toISOString().split('T')[0];
        const memberKey = this.selectedMember;

        if (!this.weeklyData[memberKey]) {
            this.weeklyData[memberKey] = {};
        }

        const weekData = {};
        document.querySelectorAll('#weeklyTimesheetBody tr').forEach(row => {
            const projectId = row.querySelector('.time-input').dataset.project;
            weekData[projectId] = {};

            ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'].forEach(day => {
                const input = row.querySelector(`[data-day="${day}"]`);
                weekData[projectId][day] = parseFloat(input.value) || 0;
            });
        });

        this.weeklyData[memberKey][weekKey] = weekData;

        // Save to localStorage
        localStorage.setItem('weeklyTimesheetData', JSON.stringify(this.weeklyData));

        // Show success message
        const saveBtn = document.getElementById('saveWeeklyData');
        const originalText = saveBtn.innerHTML;
        saveBtn.innerHTML = '<i class="fas fa-check"></i> Saved!';
        saveBtn.classList.add('btn-success');

        setTimeout(() => {
            saveBtn.innerHTML = originalText;
            saveBtn.classList.remove('btn-success');
        }, 2000);
    }

    saveData() {
        const data = {
            summary: this.summaryData,
            details: this.detailsData,
            projects: this.projects, // Save the projects array
            timestamp: new Date().toISOString()
        };

        // Save main data
        localStorage.setItem('timesheetData', JSON.stringify(data));
        console.log('💾 Main data saved:', Object.keys(data));
        
        // Save allocated hours data if it exists
        if (this.memberAllocatedHours) {
            localStorage.setItem('timesheetAllocatedHours', JSON.stringify(this.memberAllocatedHours));
            console.log('💾 Allocated hours saved:', Object.keys(this.memberAllocatedHours).length, 'members');
        }
        
        // Save weekly timesheet data if it exists
        if (this.weeklyAssignments) {
            localStorage.setItem('timesheetWeeklyData', JSON.stringify(this.weeklyAssignments));
            console.log('💾 Weekly data saved:', Object.keys(this.weeklyAssignments).length, 'members');
        }
        
        // Save PTO data
        if (this.memberPTO && Object.keys(this.memberPTO).length > 0) {
            localStorage.setItem('memberPTO', JSON.stringify(this.memberPTO));
            console.log('💾 PTO data saved:', Object.keys(this.memberPTO).length, 'members');
            console.log('📋 PTO values:', this.memberPTO);
        }
        
        console.log('💾 All data saved to localStorage:', {
            mainData: Object.keys(data),
            projectsCount: this.projects.length,
            allocatedHours: this.memberAllocatedHours ? Object.keys(this.memberAllocatedHours).length : 0,
            weeklyData: this.weeklyAssignments ? Object.keys(this.weeklyAssignments).length : 0,
            ptoData: this.memberPTO ? Object.keys(this.memberPTO).length : 0
        });
        
        // Show success message
        this.showNotification('Data saved successfully!', 'success');
    }

    exportData() {
        try {
            // Create a new workbook
            const wb = XLSX.utils.book_new();
            
            // Export Summary View data
            this.exportSummarySheet(wb);
            
            // Export Project Details data
            this.exportProjectDetailsSheet(wb);
            
            // Export Project Assignments data
            this.exportProjectAssignmentsSheet(wb);
            
            // Export Team Members data
            this.exportTeamMembersSheet(wb);
            
            // Export Weekly Entry data (if available)
            this.exportWeeklyDataSheet(wb);
            
            // Generate filename with current date
            const filename = `Enhanced-Timesheet-Export-${new Date().toISOString().split('T')[0]}.xlsx`;
            
            // Write the workbook
            XLSX.writeFile(wb, filename);
            
            this.showNotification('Excel file exported successfully!', 'success');
            console.log('✅ Excel export completed:', filename);
            
        } catch (error) {
            console.error('❌ Export failed:', error);
            this.showNotification('Export failed. Please try again.', 'error');
        }
    }

    exportSummarySheet(wb) {
        // Prepare summary data for export
        const summaryExportData = [];
        
        // Add header row
        summaryExportData.push([
            'Teams', 'Project Name', 'Project ID', 'Resource Name', 'Anthem ID',
            'Hours to Allocate', 'Start Date', 'End Date', 'Days', 'Hrs',
            'Used', 'Remaining', 'Assigned Total', 'Used Total',
            '1st Week', '2nd Week', '3rd Week', '4th Week', '5th Week'
        ]);
        
        // Add data rows
        this.summaryData.forEach(row => {
            summaryExportData.push([
                row.team || '',
                row.projectName || '',
                row.projectId || '',
                row.resourceName || '',
                row.anthemId || '',
                row.hoursToAllocate || 0,
                row.startDate || '',
                row.endDate || '',
                row.days || 0,
                row.hrs || 0,
                row.used || 0,
                row.remaining || 0,
                row.assignedTotal || 0,
                row.usedTotal || 0,
                row.week1 || 0,
                row.week2 || 0,
                row.week3 || 0,
                row.week4 || 0,
                row.week5 || 0
            ]);
        });
        
        const ws = XLSX.utils.aoa_to_sheet(summaryExportData);
        XLSX.utils.book_append_sheet(wb, ws, 'Summary View');
    }

    exportProjectDetailsSheet(wb) {
        // Prepare project details data for export
        const detailsExportData = [];
        
        // Create header row with dynamic project columns
        const headerRow = ['Team Member'];
        
        // Add project headers
        this.projects.forEach(project => {
            headerRow.push(`${project.id} - ${project.name}`);
        });
        
        // Add capacity columns
        headerRow.push('Total Hours', 'PTO Days', 'Required Hours', 'Available Hours', 'Utilization %');
        
        detailsExportData.push(headerRow);
        
        // Add release date row
        const releaseDateRow = ['RELEASE DATE'];
        this.projects.forEach(project => {
            releaseDateRow.push(this.formatReleaseDate(project.releaseDate));
        });
        releaseDateRow.push('-', '-', '-', '-', '-'); // Fill capacity columns
        detailsExportData.push(releaseDateRow);
        
        // Add approved hours row
        const approvedRow = ['APPROVED HOURS'];
        this.projects.forEach(project => {
            approvedRow.push(this.getProjectAllocatedHours(project.id));
        });
        approvedRow.push(this.getTotalApprovedHours(), '-', '-', '-', '-');
        detailsExportData.push(approvedRow);
        
        // Add team member data
        this.detailsData.forEach(row => {
            if (row.isTotal || row.isApprovedSummary || row.isAssignedSummary || row.isRemainingSummary) {
                // Handle summary rows
                const summaryRow = [row.teamMember];
                this.projects.forEach(project => {
                    summaryRow.push(row[project.id] || 0);
                });
                summaryRow.push(row.totalHours || 0, '-', '-', '-', '-');
                detailsExportData.push(summaryRow);
            } else {
                // Handle regular team member rows
                const memberRow = [row.teamMember];
                this.projects.forEach(project => {
                    memberRow.push(row[project.id] || 0);
                });
                
                // Calculate capacity data
                const capacityData = this.getMemberCapacityStatus(row.teamMember);
                memberRow.push(
                    row.totalHours || 0,
                    capacityData.ptoDays,
                    capacityData.required,
                    capacityData.available,
                    capacityData.utilization + '%'
                );
                detailsExportData.push(memberRow);
            }
        });
        
        const ws = XLSX.utils.aoa_to_sheet(detailsExportData);
        XLSX.utils.book_append_sheet(wb, ws, 'Project Details');
    }

    exportProjectAssignmentsSheet(wb) {
        const assignmentsData = [];
        
        // Add header
        assignmentsData.push([
            'Project ID', 'Project Name', 'Total Hours', 'Team Members Assigned', 
            'Average Hours per Member', 'Status'
        ]);
        
        // Add project assignment data
        this.projects.forEach(project => {
            const projectData = this.getProjectData(project.id);
            let status = 'Active';
            if (projectData.totalHours === 0) status = 'Not Assigned';
            else if (projectData.totalHours > 200) status = 'High Load';
            else if (projectData.totalHours < 50) status = 'Low Load';
            
            assignmentsData.push([
                project.id,
                project.name,
                projectData.totalHours,
                projectData.memberCount,
                projectData.avgHours,
                status
            ]);
        });
        
        const ws = XLSX.utils.aoa_to_sheet(assignmentsData);
        XLSX.utils.book_append_sheet(wb, ws, 'Project Assignments');
    }

    exportTeamMembersSheet(wb) {
        const membersData = [];
        
        // Add header
        membersData.push([
            'Team Member', 'Total Hours', 'Projects Count', 'Avg Hours per Project',
            'Workload Status', 'Top Project', 'Utilization %'
        ]);
        
        // Add team member data
        this.detailsData.forEach(row => {
            if (row.isTotal || row.isApprovedSummary || row.isAssignedSummary || row.isRemainingSummary) return;
            
            const memberData = this.getMemberData(row);
            membersData.push([
                row.teamMember,
                row.totalHours,
                memberData.projectCount,
                memberData.avgHours,
                memberData.workloadStatus,
                `${memberData.topProject.name} (${memberData.topProject.hours}h)`,
                memberData.utilization + '%'
            ]);
        });
        
        const ws = XLSX.utils.aoa_to_sheet(membersData);
        XLSX.utils.book_append_sheet(wb, ws, 'Team Members');
    }

    exportWeeklyDataSheet(wb) {
        if (!this.weeklyData || Object.keys(this.weeklyData).length === 0) {
            // Create empty sheet with headers if no weekly data
            const weeklyData = [
                ['Team Member', 'Week', 'Project', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Total'],
                ['No weekly timesheet data available', '', '', '', '', '', '', '', '', '', '']
            ];
            const ws = XLSX.utils.aoa_to_sheet(weeklyData);
            XLSX.utils.book_append_sheet(wb, ws, 'Weekly Entry');
            return;
        }
        
        const weeklyData = [];
        
        // Add header
        weeklyData.push([
            'Team Member', 'Week', 'Project', 'Saturday', 'Sunday', 'Monday', 
            'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Total'
        ]);
        
        // Add weekly timesheet data
        Object.keys(this.weeklyData).forEach(memberName => {
            const memberWeeks = this.weeklyData[memberName];
            Object.keys(memberWeeks).forEach(weekKey => {
                const weekData = memberWeeks[weekKey];
                Object.keys(weekData).forEach(projectId => {
                    const projectWeekData = weekData[projectId];
                    const total = Object.values(projectWeekData).reduce((sum, hours) => sum + (hours || 0), 0);
                    
                    weeklyData.push([
                        memberName,
                        weekKey,
                        projectId,
                        projectWeekData.sat || 0,
                        projectWeekData.sun || 0,
                        projectWeekData.mon || 0,
                        projectWeekData.tue || 0,
                        projectWeekData.wed || 0,
                        projectWeekData.thu || 0,
                        projectWeekData.fri || 0,
                        total
                    ]);
                });
            });
        });
        
        const ws = XLSX.utils.aoa_to_sheet(weeklyData);
        XLSX.utils.book_append_sheet(wb, ws, 'Weekly Entry');
    }

    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.classList.add('show');
        }, 100);

        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 3000);
    }

    closeModal() {
        document.getElementById('editModal').style.display = 'none';
    }

    editCell(cell) {
        if (cell.querySelector('input')) return; // Already editing

        const currentValue = cell.textContent;
        const input = document.createElement('input');
        input.type = 'number';
        input.value = currentValue;
        input.className = 'cell-input';
        input.min = '0';
        input.step = '0.5';

        // Style the input to match the cell
        input.style.width = '100%';
        input.style.border = 'none';
        input.style.background = 'transparent';
        input.style.textAlign = 'center';
        input.style.fontSize = 'inherit';

        // Replace cell content with input
        cell.innerHTML = '';
        cell.appendChild(input);
        input.focus();
        input.select();

        // Handle input events
        input.addEventListener('blur', () => {
            this.updateProjectHours(cell);
        });

        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                input.blur();
            }
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                cell.textContent = currentValue;
            }
        });
    }

    updateProjectHours(cell) {
        const input = cell.querySelector('input');
        if (!input) return;

        const newValue = parseFloat(input.value) || 0;
        const field = cell.dataset.field;
        const id = parseInt(cell.dataset.id);
        const cellType = cell.dataset.type;
        const isPTOCell = cell.classList.contains('pto-cell') && cellType === 'pto';
        const isApprovedCell = cell.classList.contains('approved-cell');

        if (isPTOCell) {
            // Handle PTO cell update
            const memberName = cell.dataset.member;
            this.updateMemberPTO(memberName, newValue);
            cell.textContent = newValue;
            
            // Show success feedback
            cell.style.backgroundColor = '#d4edda';
            setTimeout(() => {
                cell.style.backgroundColor = '';
            }, 1000);
            
            console.log(`Updated PTO for ${memberName} to ${newValue} days`);
            
        } else if (isApprovedCell) {
            // Handle approved hours cell update
            this.updateProjectAllocatedHours(field, newValue);
            cell.textContent = newValue;
            
            // Show success feedback
            cell.style.backgroundColor = '#d4edda';
            setTimeout(() => {
                cell.style.backgroundColor = '';
            }, 1000);
            
            console.log(`Updated approved hours for ${field} to ${newValue}`);
            
        } else {
            // Handle regular project hours cell update
            const row = this.detailsData.find(r => r.id === id);
            if (row && field) {
                row[field] = newValue;
                
                // Recalculate total hours for this row
                this.calculateRowTotal(row);
                
                // Update the cell display
                cell.textContent = newValue;
                
                // Re-render the table to update totals
                this.renderDetailsTable();
                
                // Show success feedback
                cell.style.backgroundColor = '#d4edda';
                setTimeout(() => {
                    cell.style.backgroundColor = '';
                }, 1000);

                console.log(`Updated ${field} for ${row.teamMember} to ${newValue}`);
            }
        }
        
        // Auto-save the data after any changes
        this.saveData();
    }

    calculateRowTotal(row) {
        // Calculate total hours for a team member row
        if (row.isTotal || row.isApprovedSummary || row.isAssignedSummary || row.isRemainingSummary) {
            return; // Don't calculate for summary rows
        }

        // Calculate total dynamically based on current projects
        row.totalHours = this.projects.reduce((total, project) => {
            return total + (row[project.id] || 0);
        }, 0);
    }

    calculateAllTotals() {
        console.log('🔢 Calculating all totals...');
        
        // First, calculate individual row totals
        this.detailsData.forEach(row => {
            if (!row.isTotal && !row.isApprovedSummary && !row.isAssignedSummary && !row.isRemainingSummary) {
                this.calculateRowTotal(row);
            }
        });

        // Find or create the total row
        let totalRow = this.detailsData.find(row => row.isTotal);
        if (!totalRow) {
            totalRow = {
                id: Math.max(...this.detailsData.map(r => r.id || 0)) + 1,
                teamMember: 'TOTAL',
                totalHours: 0,
                isTotal: true
            };
            this.detailsData.push(totalRow);
        }

        // Calculate column totals for each project
        this.projects.forEach(project => {
            const projectTotal = this.detailsData.reduce((sum, row) => {
                if (!row.isTotal && !row.isApprovedSummary && !row.isAssignedSummary && !row.isRemainingSummary) {
                    return sum + (row[project.id] || 0);
                }
                return sum;
            }, 0);
            totalRow[project.id] = projectTotal;
        });

        // Calculate grand total
        totalRow.totalHours = this.detailsData.reduce((sum, row) => {
            if (!row.isTotal && !row.isApprovedSummary && !row.isAssignedSummary && !row.isRemainingSummary) {
                return sum + (row.totalHours || 0);
            }
            return sum;
        }, 0);

        // Create or update summary rows (APPROVED HOURS, ASSIGNED HOURS, REMAINING HOURS)
        this.calculateSummaryRows();

        console.log('✅ All totals calculated');
    }

    calculateSummaryRows() {
        // Remove existing summary rows except total
        this.detailsData = this.detailsData.filter(row => 
            !row.isApprovedSummary && !row.isAssignedSummary && !row.isRemainingSummary
        );

        // Find the total row
        const totalRow = this.detailsData.find(row => row.isTotal);
        if (!totalRow) return;

        // Create APPROVED HOURS row
        const approvedRow = {
            id: Math.max(...this.detailsData.map(r => r.id || 0)) + 1,
            teamMember: 'APPROVED HOURS',
            totalHours: this.getTotalApprovedHours(),
            isApprovedSummary: true
        };

        // Add approved hours for each project
        this.projects.forEach(project => {
            approvedRow[project.id] = this.getProjectAllocatedHours(project.id);
        });

        // Create ASSIGNED HOURS row (same as TOTAL)
        const assignedRow = {
            id: Math.max(...this.detailsData.map(r => r.id || 0)) + 2,
            teamMember: 'ASSIGNED HOURS',
            totalHours: totalRow.totalHours,
            isAssignedSummary: true
        };

        // Copy project totals from total row
        this.projects.forEach(project => {
            assignedRow[project.id] = totalRow[project.id] || 0;
        });

        // Create REMAINING HOURS row
        const remainingRow = {
            id: Math.max(...this.detailsData.map(r => r.id || 0)) + 3,
            teamMember: 'REMAINING HOURS',
            totalHours: approvedRow.totalHours - assignedRow.totalHours,
            isRemainingSummary: true
        };

        // Calculate remaining hours for each project
        this.projects.forEach(project => {
            const approved = approvedRow[project.id] || 0;
            const assigned = assignedRow[project.id] || 0;
            remainingRow[project.id] = approved - assigned;
        });

        // Add summary rows after the total row
        const totalIndex = this.detailsData.findIndex(row => row.isTotal);
        if (totalIndex !== -1) {
            this.detailsData.splice(totalIndex + 1, 0, approvedRow, assignedRow, remainingRow);
        }
    }
}

// Initialize the timesheet system when the page loads
let timesheetSystem;
let validator;

// Global function to upload Excel data
function uploadExcelData() {
    if (timesheetSystem) {
        document.getElementById('excelUpload').click();
    } else {
        console.log('❌ Timesheet system not initialized yet');
    }
}

// Debug function to check system status
function debugTimesheetSystem() {
    console.log('=== Timesheet System Debug ===');
    console.log('DOM loaded:', document.readyState);
    console.log('Tab buttons found:', document.querySelectorAll('.tab-btn').length);
    console.log('Tab contents found:', document.querySelectorAll('.tab-content').length);
    console.log('TimesheetSystem instance:', !!timesheetSystem);
    console.log('Validator instance:', !!validator);
    
    // Test tab button data attributes
    document.querySelectorAll('.tab-btn').forEach((btn, index) => {
        console.log(`Tab ${index + 1}:`, btn.dataset.tab, btn.textContent.trim());
    });
}

document.addEventListener('DOMContentLoaded', () => {
    console.log('DOMContentLoaded event fired');
    
    try {
        timesheetSystem = new TimesheetSystem();
        console.log('TimesheetSystem created successfully');
        
        validator = new TimesheetValidator(timesheetSystem);
        console.log('Validator created successfully');
        
        // Debug system status
        setTimeout(debugTimesheetSystem, 100);
        
    } catch (error) {
        console.error('Error initializing timesheet system:', error);
        alert('Error initializing timesheet system. Check console for details.');
    }
});

// Fallback initialization if DOMContentLoaded doesn't fire
window.addEventListener('load', () => {
    if (!timesheetSystem) {
        console.log('Fallback initialization triggered');
        try {
            timesheetSystem = new TimesheetSystem();
            validator = new TimesheetValidator(timesheetSystem);
            console.log('Fallback initialization successful');
        } catch (error) {
            console.error('Fallback initialization failed:', error);
        }
    }
});
