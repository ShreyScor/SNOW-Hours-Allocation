// Enhanced Validation and Auto-calculation Module
class TimesheetValidator {
    constructor(timesheetSystem) {
        this.system = timesheetSystem;
        this.validationRules = {
            hoursToAllocate: { min: 0, max: 200, type: 'number' },
            used: { min: 0, max: 200, type: 'number' },
            anthemId: { required: true, type: 'string' },
            startDate: { required: true, type: 'date' },
            endDate: { required: true, type: 'date' },
            projectHours: { min: 0, max: 80, type: 'number' }
        };
        this.init();
    }

    init() {
        this.addValidationListeners();
        this.setupAutoCalculation();
    }

    addValidationListeners() {
        // Add validation to all editable cells
        document.addEventListener('blur', (e) => {
            if (e.target.classList.contains('cell-input')) {
                this.validateCell(e.target);
            }
        }, true);

        // Add real-time validation for project hours
        document.addEventListener('input', (e) => {
            if (e.target.classList.contains('cell-input')) {
                this.validateInput(e.target);
            }
        }, true);
    }

    validateCell(input) {
        const cell = input.parentElement;
        const field = cell.dataset.field;
        const value = input.value.trim();
        
        // Remove previous error styling
        this.clearValidationError(cell);

        // Validate based on field type
        const validation = this.validateField(field, value);
        
        if (!validation.isValid) {
            this.showValidationError(cell, validation.message);
            return false;
        }

        return true;
    }

    validateField(field, value) {
        const rules = this.validationRules;
        
        // Check if field has specific rules
        if (field in rules) {
            const rule = rules[field];
            
            // Required field check
            if (rule.required && (!value || value === '')) {
                return { isValid: false, message: 'This field is required' };
            }

            // Type validation
            if (value && rule.type === 'number') {
                const numValue = parseFloat(value);
                if (isNaN(numValue)) {
                    return { isValid: false, message: 'Please enter a valid number' };
                }

                // Min/Max validation
                if (rule.min !== undefined && numValue < rule.min) {
                    return { isValid: false, message: `Value must be at least ${rule.min}` };
                }
                if (rule.max !== undefined && numValue > rule.max) {
                    return { isValid: false, message: `Value cannot exceed ${rule.max}` };
                }
            }

            // Date validation
            if (value && rule.type === 'date') {
                const dateValue = new Date(value);
                if (isNaN(dateValue.getTime())) {
                    return { isValid: false, message: 'Please enter a valid date' };
                }
            }
        }

        // Project hours validation
        if (field && field.startsWith('PRJ')) {
            return this.validateProjectHours(value);
        }

        return { isValid: true };
    }

    validateProjectHours(value) {
        if (!value || value === '') return { isValid: true };
        
        const numValue = parseFloat(value);
        if (isNaN(numValue)) {
            return { isValid: false, message: 'Please enter a valid number' };
        }

        if (numValue < 0) {
            return { isValid: false, message: 'Hours cannot be negative' };
        }

        if (numValue > 80) {
            return { isValid: false, message: 'Weekly hours cannot exceed 80' };
        }

        return { isValid: true };
    }

    validateInput(input) {
        const cell = input.parentElement;
        const field = cell.dataset.field;
        const value = input.value;

        // Real-time validation for numbers
        if (field && (field === 'hoursToAllocate' || field === 'used' || field.startsWith('PRJ'))) {
            // Remove non-numeric characters except decimal point
            const cleanValue = value.replace(/[^0-9.]/g, '');
            if (cleanValue !== value) {
                input.value = cleanValue;
            }

            // Prevent multiple decimal points
            const parts = cleanValue.split('.');
            if (parts.length > 2) {
                input.value = parts[0] + '.' + parts.slice(1).join('');
            }
        }
    }

    showValidationError(cell, message) {
        cell.classList.add('validation-error');
        
        // Create or update error tooltip
        let tooltip = cell.querySelector('.error-tooltip');
        if (!tooltip) {
            tooltip = document.createElement('div');
            tooltip.className = 'error-tooltip';
            cell.appendChild(tooltip);
        }
        tooltip.textContent = message;
        tooltip.style.display = 'block';

        // Auto-hide after 5 seconds
        setTimeout(() => {
            this.clearValidationError(cell);
        }, 5000);
    }

    clearValidationError(cell) {
        cell.classList.remove('validation-error');
        const tooltip = cell.querySelector('.error-tooltip');
        if (tooltip) {
            tooltip.style.display = 'none';
        }
    }

    setupAutoCalculation() {
        // Note: saveCell method integration will be handled by the main system
    }

    performAutoCalculations(cell) {
        const field = cell.dataset.field;
        const id = parseInt(cell.dataset.id);

        // Auto-calculate remaining hours when used hours change
        if (field === 'used') {
            this.calculateRemainingHours(id);
        }

        // Auto-calculate days when hours change
        if (field === 'hoursToAllocate' || field === 'hrs') {
            this.calculateDays(id);
        }

        // Auto-calculate date range when start/end dates change
        if (field === 'startDate' || field === 'endDate') {
            this.calculateDateRange(id);
        }

        // Auto-calculate total hours for project details
        if (field && field.startsWith('PRJ')) {
            this.calculateProjectTotals(id);
        }

        // Update overall statistics
        this.system.updateStats();
    }

    calculateRemainingHours(id) {
        const row = this.system.summaryData.find(r => r.id === id);
        if (row) {
            row.remaining = Math.max(0, (row.hoursToAllocate || 0) - (row.used || 0));
            
            // Update the UI
            const remainingCell = document.querySelector(`[data-field="remaining"][data-id="${id}"]`);
            if (remainingCell) {
                remainingCell.textContent = row.remaining;
                
                // Add visual indicator for over-allocation
                if (row.remaining < 0) {
                    remainingCell.classList.add('over-allocated');
                } else {
                    remainingCell.classList.remove('over-allocated');
                }
            }
        }
    }

    calculateDays(id) {
        const row = this.system.summaryData.find(r => r.id === id);
        if (row) {
            const hours = row.hoursToAllocate || row.hrs || 0;
            row.days = parseFloat((hours / 8).toFixed(1));
            
            // Update the UI
            const daysCell = document.querySelector(`[data-field="days"][data-id="${id}"]`);
            if (daysCell) {
                daysCell.textContent = row.days;
            }
        }
    }

    calculateDateRange(id) {
        const row = this.system.summaryData.find(r => r.id === id);
        if (row && row.startDate && row.endDate) {
            const start = new Date(row.startDate);
            const end = new Date(row.endDate);
            
            if (start <= end) {
                const diffTime = Math.abs(end - start);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                
                // Update days if not manually set
                if (!row.manualDays) {
                    row.calculatedDays = diffDays;
                }
            }
        }
    }

    calculateProjectTotals(id) {
        const row = this.system.detailsData.find(r => r.id === id);
        if (row) {
            this.system.calculateRowTotal(row);
            
            // Update the total cell
            const totalCell = document.querySelector(`#detailsTableBody tr:nth-child(${id}) .total-cell`);
            if (totalCell) {
                totalCell.textContent = row.totalHours;
                
                // Add visual indicators for total hours
                totalCell.classList.remove('low-hours', 'high-hours', 'full-time');
                if (row.totalHours < 20) {
                    totalCell.classList.add('low-hours');
                } else if (row.totalHours > 40) {
                    totalCell.classList.add('high-hours');
                } else if (row.totalHours === 40) {
                    totalCell.classList.add('full-time');
                }
            }
        }
    }

    // Bulk validation method
    validateAllData() {
        const errors = [];

        // Validate summary data
        this.system.summaryData.forEach((row, index) => {
            const rowErrors = this.validateSummaryRow(row, index);
            errors.push(...rowErrors);
        });

        // Validate details data
        this.system.detailsData.forEach((row, index) => {
            const rowErrors = this.validateDetailsRow(row, index);
            errors.push(...rowErrors);
        });

        return errors;
    }

    validateSummaryRow(row, index) {
        const errors = [];
        const rowLabel = `Summary Row ${index + 1}`;

        if (!row.resourceName || row.resourceName.trim() === '') {
            errors.push(`${rowLabel}: Resource name is required`);
        }

        if (!row.anthemId || row.anthemId.toString().trim() === '') {
            errors.push(`${rowLabel}: Anthem ID is required`);
        }

        if (row.hoursToAllocate < 0) {
            errors.push(`${rowLabel}: Hours to allocate cannot be negative`);
        }

        if (row.used < 0) {
            errors.push(`${rowLabel}: Used hours cannot be negative`);
        }

        if (row.used > row.hoursToAllocate) {
            errors.push(`${rowLabel}: Used hours cannot exceed allocated hours`);
        }

        if (row.startDate && row.endDate) {
            const start = new Date(row.startDate);
            const end = new Date(row.endDate);
            if (start > end) {
                errors.push(`${rowLabel}: Start date cannot be after end date`);
            }
        }

        return errors;
    }

    validateDetailsRow(row, index) {
        const errors = [];
        const rowLabel = `Details Row ${index + 1} (${row.teamMember})`;

        if (!row.teamMember || row.teamMember.trim() === '') {
            errors.push(`${rowLabel}: Team member name is required`);
        }

        // Check for reasonable total hours
        if (row.totalHours > 80) {
            errors.push(`${rowLabel}: Total hours (${row.totalHours}) exceeds reasonable limit of 80 hours per week`);
        }

        // Check individual project allocations
        Object.keys(row).forEach(key => {
            if (key.startsWith('PRJ') && row[key] > 40) {
                errors.push(`${rowLabel}: Project ${key} allocation (${row[key]} hours) seems unusually high`);
            }
        });

        return errors;
    }

    // Export validation report
    generateValidationReport() {
        const errors = this.validateAllData();
        const report = {
            timestamp: new Date().toISOString(),
            totalErrors: errors.length,
            errors: errors,
            summary: {
                summaryRows: this.system.summaryData.length,
                detailRows: this.system.detailsData.length,
                totalAllocatedHours: this.system.summaryData.reduce((sum, row) => sum + (row.hoursToAllocate || 0), 0),
                totalUsedHours: this.system.summaryData.reduce((sum, row) => sum + (row.used || 0), 0)
            }
        };

        return report;
    }
}

// Add validation styles to the page
const validationStyles = `
    .validation-error {
        background-color: rgba(231, 76, 60, 0.1) !important;
        border: 2px solid #e74c3c !important;
    }

    .error-tooltip {
        position: absolute;
        background: #e74c3c;
        color: white;
        padding: 5px 10px;
        border-radius: 4px;
        font-size: 12px;
        top: 100%;
        left: 0;
        z-index: 1000;
        white-space: nowrap;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
        display: none;
    }

    .error-tooltip::before {
        content: '';
        position: absolute;
        top: -5px;
        left: 10px;
        border-left: 5px solid transparent;
        border-right: 5px solid transparent;
        border-bottom: 5px solid #e74c3c;
    }

    .over-allocated {
        background-color: rgba(231, 76, 60, 0.2) !important;
        color: #c0392b !important;
        font-weight: bold;
    }

    .low-hours {
        background-color: rgba(241, 196, 15, 0.2) !important;
        color: #f39c12 !important;
    }

    .high-hours {
        background-color: rgba(231, 76, 60, 0.2) !important;
        color: #e74c3c !important;
    }

    .full-time {
        background-color: rgba(46, 204, 113, 0.2) !important;
        color: #27ae60 !important;
        font-weight: bold;
    }
`;

// Inject validation styles
const styleSheet = document.createElement('style');
styleSheet.textContent = validationStyles;
document.head.appendChild(styleSheet);

// Export for use in main script
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TimesheetValidator;
}
