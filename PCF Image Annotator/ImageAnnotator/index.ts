import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as React from "react";
import { MainControl } from "./components/MainControl";
import type { Root } from "react-dom/client";

// Import react-dom/client using require to avoid webpack module resolution issues
// This is a workaround for webpack not properly resolving the /client subpath export
const ReactDOMClient = require("react-dom/client") as typeof import("react-dom/client");
const { createRoot } = ReactDOMClient;

export class ALMImageAnnotatorV2 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private _notifyOutputChanged: () => void;
    private _container: HTMLDivElement;
    private _root: Root;
    private _annotatedImage: string | null = null;
    private _resetKey: number = 0;
    private _previousResetValue: boolean = false;
    private _previousResetToken: string = "";
    private _notifyTimeout: number | null = null;
    private _lastTheme: { primaryColor: string; textColor: string; borderRadius: number } | null = null;
    private _shouldRender: boolean = true;
    private _containerWidth: number = 0;
    private _containerHeight: number = 0;

    /**
     * Empty constructor.
     */
    constructor() {
        // Empty
    }

    /**
     * Used to initialize the control instance. Controls can kick off remote server calls and other initialization actions here.
     * Data-set values are not initialized here, use updateView.
     * @param context The entire property bag available to control via Context Object; It contains values as set up by the customizer mapped to property names defined in the manifest, as well as utility functions.
     * @param notifyOutputChanged A callback method to alert the framework that the control has new outputs ready to be retrieved asynchronously.
     * @param state A piece of data that persists in one session for a single user. Can be set at any point in a controls life cycle by calling 'setControlState' in the Mode interface.
     * @param container If a control is marked control-type='standard', it will receive an empty div element within which it can render its content.
     */
    public init(
        context: ComponentFramework.Context<IInputs>,
        notifyOutputChanged: () => void,
        state: ComponentFramework.Dictionary,
        container: HTMLDivElement
    ): void {
        this._notifyOutputChanged = notifyOutputChanged;
        this._container = container;
        this._root = createRoot(this._container);
        // Clear output on initialization (when camera opens)
        this._annotatedImage = "";
        this._notifyOutputChanged();
    }

    /**
     * Called when any value in the property bag has changed. This includes field values, data-sets, global values such as container height and width, offline status, control metadata values such as label, visible, etc.
     * @param context The entire property bag available to control via Context Object; It contains values as set up by the customizer mapped to names defined in the manifest, as well as utility functions
     */
    public updateView(context: ComponentFramework.Context<IInputs>): void {
        const theme = {
            primaryColor: context.parameters.themeColor?.raw || "#0078d4",
            textColor: context.parameters.buttonTextColor?.raw || "#ffffff",
            borderRadius: context.parameters.buttonRadius?.raw || 4
        };

        // Get container dimensions from Power Apps context
        const containerWidth = context.mode.allocatedWidth > 0 ? context.mode.allocatedWidth : this._container.clientWidth || 300;
        const containerHeight = context.mode.allocatedHeight > 0 ? context.mode.allocatedHeight : this._container.clientHeight || 300;
        
        const dimensionsChanged = this._containerWidth !== containerWidth || this._containerHeight !== containerHeight;
        this._containerWidth = containerWidth;
        this._containerHeight = containerHeight;

        // Handle reset triggers.
        // In Canvas apps, boolean pulses like false->true->false can be coalesced to the final value,
        // so resetToken is provided as a reliable "change to trigger" input.
        let resetTriggered = false;

        const resetTokenRaw = context.parameters.resetToken?.raw;
        const resetToken = resetTokenRaw == null ? "" : String(resetTokenRaw);
        const resetTokenChanged = resetToken !== this._previousResetToken;
        if (resetTokenChanged && resetToken !== "") {
            this._triggerReset();
            resetTriggered = true;
        }
        this._previousResetToken = resetToken;

        const resetValue = context.parameters.resetControl?.raw === true;
        if (!resetTriggered && resetValue && !this._previousResetValue) {
            this._triggerReset();
        }
        this._previousResetValue = resetValue;

        // Re-render if theme changed, reset was triggered, or dimensions changed
        const themeChanged = !this._lastTheme || 
            this._lastTheme.primaryColor !== theme.primaryColor ||
            this._lastTheme.textColor !== theme.textColor ||
            this._lastTheme.borderRadius !== theme.borderRadius;

        // Get showCamera property (default to true if not set)
        const showCamera = context.parameters.showCamera?.raw !== false;

        if (this._shouldRender || themeChanged || dimensionsChanged) {
            this._lastTheme = theme;
            this._shouldRender = false;
            
            this._root.render(
                React.createElement(MainControl, {
                    onSave: this.handleSave,
                    onCapture: this.handleCapture,
                    onCameraOpen: this.handleCameraOpen,
                    theme: theme,
                    resetKey: this._resetKey,
                    containerWidth: containerWidth,
                    containerHeight: containerHeight,
                    showCamera: showCamera
                })
            );
        }
    }

    private handleSave = (png: string) => {
        this._annotatedImage = png;
        this._debouncedNotify();
    };

    private handleCapture = (imageSrc: string) => {
        this._annotatedImage = imageSrc;
        this._debouncedNotify();
    };

    private handleCameraOpen = () => {
        // Clear output when camera opens
        this._annotatedImage = "";
        // Clear any pending debounced notifications and notify immediately
        if (this._notifyTimeout !== null) {
            window.clearTimeout(this._notifyTimeout);
            this._notifyTimeout = null;
        }
        this._notifyOutputChanged();
    };

    private _triggerReset(): void {
        this._annotatedImage = "";
        this._resetKey += 1;
        this._shouldRender = true;
        if (this._notifyTimeout !== null) {
            window.clearTimeout(this._notifyTimeout);
            this._notifyTimeout = null;
        }
        this._notifyOutputChanged();
    }

    private _debouncedNotify = () => {
        // Clear existing timeout
        if (this._notifyTimeout !== null) {
            window.clearTimeout(this._notifyTimeout);
        }
        // Debounce notifications to prevent excessive updates
        this._notifyTimeout = window.setTimeout(() => {
            this._notifyOutputChanged();
            this._notifyTimeout = null;
        }, 300); // 300ms debounce
    };

    /**
     * It is called by the framework prior to a control receiving new data.
     * @returns an object based on nomenclature defined in manifest, expecting object[s] for property marked as "bound" or "output"
     */
    public getOutputs(): IOutputs {
        return {
            annotatedImage: this._annotatedImage ?? ""
        };
    }

    /**
     * Called when the control is to be removed from the DOM tree. Controls should use this call for cleanup.
     * i.e. cancelling any pending remote calls, removing listeners, etc.
     */
    public destroy(): void {
        // Clear any pending notifications
        if (this._notifyTimeout !== null) {
            window.clearTimeout(this._notifyTimeout);
            this._notifyTimeout = null;
        }
        if (this._root) {
            this._root.unmount();
        }
    }
}
