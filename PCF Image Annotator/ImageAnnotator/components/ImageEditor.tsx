import * as React from 'react';
import { Canvas, FabricImage, Rect, Circle, IText, PencilBrush, FabricObject } from 'fabric';
import { ITheme } from './MainControl';

export interface IImageEditorProps {
    imageSrc: string;
    onSave: (png: string) => void;
    onCancel: () => void;
    theme: ITheme;
    containerWidth: number;
    containerHeight: number;
}

export const ImageEditor: React.FC<IImageEditorProps> = React.memo(({ imageSrc, onSave, onCancel, theme, containerWidth, containerHeight }) => {
    const canvasRef = React.useRef<HTMLCanvasElement>(null);
    const [fabricCanvas, setFabricCanvas] = React.useState<Canvas | null>(null);
    const [activeTool, setActiveTool] = React.useState<string>('select');
    const [selectedColor, setSelectedColor] = React.useState<string>(theme.primaryColor);
    const [cropRect, setCropRect] = React.useState<Rect | null>(null);
    const cropRectRef = React.useRef<Rect | null>(null);

    // Update cropRectRef when cropRect changes
    React.useEffect(() => {
        cropRectRef.current = cropRect;
    }, [cropRect]);

    // Debounced save function to prevent excessive updates
    const saveTimeoutRef = React.useRef<number | null>(null);
    const saveCanvasRef = React.useRef<(canvas: Canvas) => void>(undefined);
    saveCanvasRef.current = (canvas: Canvas) => {
        if (canvas && cropRectRef.current === null) {
            // Clear existing timeout
            if (saveTimeoutRef.current !== null) {
                window.clearTimeout(saveTimeoutRef.current);
            }
            // Debounce canvas save operations
            saveTimeoutRef.current = window.setTimeout(() => {
                try {
                    const png = canvas.toDataURL({
                        format: 'png',
                        quality: 0.9, // Slightly reduce quality for better performance
                        multiplier: 1
                    });
                    onSave(png);
                } catch (error) {
                    console.error("Error saving canvas:", error);
                }
                saveTimeoutRef.current = null;
            }, 500); // 500ms debounce for canvas operations
        }
    };

    React.useEffect(() => {
        // Only initialize canvas once - !fabricCanvas check prevents recreation
        if (canvasRef.current && !fabricCanvas) {
            const canvas = new Canvas(canvasRef.current, {
                isDrawingMode: false,
                selection: true
            });

            // Load image
            loadImage(canvas, imageSrc);

            // Add event listeners for live updates
            const handleCanvasChange = () => {
                if (saveCanvasRef.current) {
                    saveCanvasRef.current(canvas);
                }
            };

            canvas.on('object:added', handleCanvasChange);
            canvas.on('object:modified', handleCanvasChange);
            canvas.on('object:removed', handleCanvasChange);
            canvas.on('path:created', handleCanvasChange);

            setFabricCanvas(canvas);

            // Cleanup function - will run when component unmounts
            return () => {
                // Clear any pending saves
                if (saveTimeoutRef.current !== null) {
                    window.clearTimeout(saveTimeoutRef.current);
                    saveTimeoutRef.current = null;
                }
                // Remove event listeners before disposing
                canvas.off('object:added', handleCanvasChange);
                canvas.off('object:modified', handleCanvasChange);
                canvas.off('object:removed', handleCanvasChange);
                canvas.off('path:created', handleCanvasChange);
                canvas.dispose();
            };
        }
    }, [imageSrc]); // Include imageSrc, but !fabricCanvas prevents recreation after first init

    // Handle container dimension changes to recalculate canvas size
    React.useEffect(() => {
        if (!fabricCanvas || !fabricCanvas.backgroundImage) return;

        const bgImage = fabricCanvas.backgroundImage as FabricImage;
        if (bgImage.width && containerWidth > 0) {
            const scale = containerWidth / bgImage.width;
            const scaledHeight = bgImage.height * scale;
            
            fabricCanvas.setWidth(containerWidth);
            fabricCanvas.setHeight(scaledHeight);
            fabricCanvas.renderAll();
        }
    }, [fabricCanvas, containerWidth]);

    const loadImage = (canvas: Canvas, src: string) => {
        FabricImage.fromURL(src).then((img) => {
            if (img.width && img.height) {
                // Use container width from Power Apps context
                const availableWidth = containerWidth > 0 ? containerWidth : 300;
                
                // Scale image to fit container width while maintaining aspect ratio
                const scale = availableWidth / img.width;
                
                img.scale(scale);
                const scaledHeight = img.height * scale;

                canvas.setWidth(availableWidth);
                canvas.setHeight(scaledHeight);
                canvas.backgroundImage = img;
                canvas.renderAll();
            }
            return null;
        }).catch(err => console.error("Error loading image", err));
    };

    // Update brush color when selectedColor changes (throttled)
    React.useEffect(() => {
        if (fabricCanvas && fabricCanvas.freeDrawingBrush) {
            // Use requestAnimationFrame for smoother updates
            const rafId = requestAnimationFrame(() => {
                if (fabricCanvas && fabricCanvas.freeDrawingBrush) {
                    fabricCanvas.freeDrawingBrush.color = selectedColor;
                }
            });
            return () => cancelAnimationFrame(rafId);
        }
    }, [selectedColor, fabricCanvas]);

    const handleColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newColor = e.target.value;
        setSelectedColor(newColor);

        // Update active object color if one is selected (throttled)
        if (fabricCanvas) {
            requestAnimationFrame(() => {
                if (fabricCanvas) {
                    const activeObject = fabricCanvas.getActiveObject();
                    if (activeObject) {
                        if (activeObject instanceof IText) {
                            activeObject.set('fill', newColor);
                        } else if (activeObject instanceof Rect || activeObject instanceof Circle) {
                            activeObject.set('stroke', newColor);
                        }
                        fabricCanvas.renderAll();
                    }
                }
            });
        }
    };

    const setDrawingMode = React.useCallback((isDrawing: boolean) => {
        if (fabricCanvas) {
            fabricCanvas.isDrawingMode = isDrawing;
            if (isDrawing) {
                fabricCanvas.freeDrawingBrush = new PencilBrush(fabricCanvas);
                fabricCanvas.freeDrawingBrush.width = 5;
                fabricCanvas.freeDrawingBrush.color = selectedColor;
            }
            setActiveTool(isDrawing ? 'draw' : 'select');

            // Remove crop rect if exists
            if (cropRectRef.current) {
                const rect = cropRectRef.current;
                if (rect && fabricCanvas) {
                    rect.off('moving');
                    rect.off('scaling');
                    fabricCanvas.remove(rect);
                    setCropRect(null);
                    cropRectRef.current = null;
                }
            }
        }
    }, [fabricCanvas, selectedColor]);

    const addShape = React.useCallback((shapeType: 'rect' | 'circle' | 'text') => {
        if (!fabricCanvas) return;
        setDrawingMode(false);
        setActiveTool(shapeType);

        // Remove crop rect if exists
        if (cropRectRef.current) {
            const rect = cropRectRef.current;
            if (rect && fabricCanvas) {
                rect.off('moving');
                rect.off('scaling');
                fabricCanvas.remove(rect);
                setCropRect(null);
                cropRectRef.current = null;
            }
        }

        let object: FabricObject | undefined;
        const center = fabricCanvas.getCenterPoint();

        if (shapeType === 'rect') {
            object = new Rect({
                left: center.x,
                top: center.y,
                fill: 'transparent',
                stroke: selectedColor,
                strokeWidth: 5,
                strokeUniform: true,
                width: 100,
                height: 100
            });
        } else if (shapeType === 'circle') {
            object = new Circle({
                left: center.x,
                top: center.y,
                fill: 'transparent',
                stroke: selectedColor,
                strokeWidth: 5,
                strokeUniform: true,
                radius: 50
            });
        } else if (shapeType === 'text') {
            object = new IText('Type here', {
                left: center.x,
                top: center.y,
                fill: selectedColor,
                fontSize: 24
            });
        }

        if (object) {
            fabricCanvas.add(object);
            fabricCanvas.setActiveObject(object);
            // Use requestAnimationFrame for smoother rendering
            requestAnimationFrame(() => {
                if (fabricCanvas) {
                    fabricCanvas.renderAll();
                }
            });
            // object:added event will trigger auto-save
        }
    }, [fabricCanvas, selectedColor, setDrawingMode]);

    const startCrop = React.useCallback(() => {
        if (!fabricCanvas) return;
        setDrawingMode(false);
        setActiveTool('crop');
        
        // Remove existing crop rect if any
        if (cropRectRef.current) {
            const existingRect = cropRectRef.current;
            existingRect.off('moving');
            existingRect.off('scaling');
            fabricCanvas.remove(existingRect);
        }

        const width = fabricCanvas.width || 300;
        const height = fabricCanvas.height || 300;

        const rect = new Rect({
            left: width * 0.1,
            top: height * 0.1,
            width: width * 0.8,
            height: height * 0.8,
            fill: 'rgba(0,0,0,0.3)',
            stroke: 'white',
            strokeDashArray: [5, 5],
            strokeWidth: 2,
            cornerColor: 'white',
            cornerSize: 10,
            transparentCorners: false
        });

        // Constrain the rectangle to stay within canvas boundaries
        const constrainCropRect = () => {
            const canvasWidth = fabricCanvas.width || 300;
            const canvasHeight = fabricCanvas.height || 300;
            
            // Get current dimensions accounting for scale
            const currentWidth = rect.width * (rect.scaleX || 1);
            const currentHeight = rect.height * (rect.scaleY || 1);
            
            // Constrain position - ensure rectangle stays within canvas
            const maxLeft = canvasWidth - currentWidth;
            const maxTop = canvasHeight - currentHeight;
            
            if (rect.left !== undefined) {
                rect.left = Math.max(0, Math.min(rect.left, maxLeft));
            }
            if (rect.top !== undefined) {
                rect.top = Math.max(0, Math.min(rect.top, maxTop));
            }
            
            // Constrain size - ensure rectangle doesn't exceed canvas bounds
            const availableWidth = canvasWidth - (rect.left || 0);
            const availableHeight = canvasHeight - (rect.top || 0);
            
            if (currentWidth > availableWidth) {
                const newScaleX = availableWidth / rect.width;
                rect.scaleX = Math.max(0.1, newScaleX);
            }
            if (currentHeight > availableHeight) {
                const newScaleY = availableHeight / rect.height;
                rect.scaleY = Math.max(0.1, newScaleY);
            }
            
            rect.setCoords();
            fabricCanvas.renderAll();
        };

        // Add event listeners to constrain movement and scaling (throttled)
        let rafId: number | null = null;
        const throttledConstrain = () => {
            if (rafId !== null) return;
            rafId = requestAnimationFrame(() => {
                constrainCropRect();
                rafId = null;
            });
        };
        rect.on('moving', throttledConstrain);
        rect.on('scaling', throttledConstrain);

        fabricCanvas.add(rect);
        fabricCanvas.setActiveObject(rect);
        setCropRect(rect);
        cropRectRef.current = rect;
        requestAnimationFrame(() => {
            if (fabricCanvas) {
                fabricCanvas.renderAll();
            }
        });
    }, [fabricCanvas, setDrawingMode]);

    const applyCrop = React.useCallback(() => {
        if (!fabricCanvas || !cropRectRef.current) return;
        const cropRect = cropRectRef.current;

        const { left, top, width, height, scaleX, scaleY } = cropRect;
        const scaledWidth = width * (scaleX || 1);
        const scaledHeight = height * (scaleY || 1);

        // Get cropped image data
        const croppedDataUrl = fabricCanvas.toDataURL({
            left: left,
            top: top,
            width: scaledWidth,
            height: scaledHeight,
            format: 'png',
            multiplier: 1
        });

        // Clear and resize canvas
        cropRect.off('moving');
        cropRect.off('scaling');
        fabricCanvas.remove(cropRect);
        setCropRect(null);
        cropRectRef.current = null;
        fabricCanvas.clear();

        // Load cropped image - it will be resized to fit parent width in loadImage
        loadImage(fabricCanvas, croppedDataUrl);

        setActiveTool('select');
        
        // Save after crop is applied (with delay to ensure image is loaded)
        setTimeout(() => {
            if (saveCanvasRef.current && fabricCanvas) {
                saveCanvasRef.current(fabricCanvas);
            }
        }, 200);
    }, [fabricCanvas]);

    const cancelCrop = React.useCallback(() => {
        if (!fabricCanvas || !cropRectRef.current) return;
        const rect = cropRectRef.current;
        rect.off('moving');
        rect.off('scaling');
        fabricCanvas.remove(rect);
        setCropRect(null);
        cropRectRef.current = null;
        setActiveTool('select');
        requestAnimationFrame(() => {
            if (fabricCanvas) {
                fabricCanvas.renderAll();
            }
        });
    }, [fabricCanvas]);

    const clearCanvas = React.useCallback(() => {
        if (fabricCanvas) {
            // Remove crop rect with proper cleanup first
            if (cropRectRef.current) {
                const rect = cropRectRef.current;
                rect.off('moving');
                rect.off('scaling');
                fabricCanvas.remove(rect);
                setCropRect(null);
                cropRectRef.current = null;
            }
            // Batch remove operations
            const objects = fabricCanvas.getObjects();
            objects.forEach((obj) => {
                fabricCanvas.remove(obj);
            });
            // Render once after all removals
            requestAnimationFrame(() => {
                if (fabricCanvas) {
                    fabricCanvas.renderAll();
                }
            });
            // Clear will trigger object:removed events, which will auto-save
        }
    }, [fabricCanvas]);

    const getBtnStyle = React.useCallback((isActive: boolean): React.CSSProperties => ({
        padding: '8px 16px',
        backgroundColor: isActive ? theme.primaryColor : 'white',
        color: isActive ? theme.textColor : 'black',
        border: `1px solid ${theme.primaryColor}`,
        borderRadius: `${theme.borderRadius}px`,
        cursor: 'pointer',
        fontWeight: 500
    }), [theme]);

    const actionBtnStyle: React.CSSProperties = {
        padding: '10px 24px',
        color: theme.textColor,
        border: 'none',
        borderRadius: `${theme.borderRadius}px`,
        cursor: 'pointer',
        fontSize: '16px',
        fontWeight: 600
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', height: '100%', overflow: 'hidden' }}>
            <div style={{ marginBottom: '10px', display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
                {activeTool === 'crop' ? (
                    <>
                        <button onClick={applyCrop} style={{ ...getBtnStyle(true), backgroundColor: '#28a745', borderColor: '#28a745', color: 'white' }}>Apply Crop</button>
                        <button onClick={cancelCrop} style={{ ...getBtnStyle(false), borderColor: '#dc3545', color: '#dc3545' }}>Cancel</button>
                    </>
                ) : (
                    <>
                        <input
                            type="color"
                            value={selectedColor}
                            onChange={handleColorChange}
                            style={{
                                width: '40px',
                                height: '40px',
                                padding: '0',
                                border: 'none',
                                borderRadius: '10px',
                                cursor: 'pointer',
                                backgroundColor: 'transparent'
                            }}
                            title="Choose Color"
                        />
                        <button onClick={() => setDrawingMode(true)} style={getBtnStyle(activeTool === 'draw')}>Draw</button>
                        <button onClick={() => addShape('rect')} style={getBtnStyle(activeTool === 'rect')}>Rectangle</button>
                        <button onClick={() => addShape('circle')} style={getBtnStyle(activeTool === 'circle')}>Circle</button>
                        <button onClick={() => addShape('text')} style={getBtnStyle(activeTool === 'text')}>Text</button>
                        <button onClick={startCrop} style={getBtnStyle(activeTool === 'crop')}>Crop</button>
                        <button onClick={clearCanvas} style={getBtnStyle(false)}>Clear</button>
                    </>
                )}
            </div>

            <div style={{ 
                border: '1px solid #ccc', 
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                width: '100%',
                display: 'flex',
                justifyContent: 'flex-start',
                alignItems: 'flex-start',
                overflow: 'hidden'
            }}>
                <canvas ref={canvasRef} style={{ maxWidth: '100%', height: 'auto' }} />
            </div>

            <div style={{ marginTop: '20px', display: 'flex', gap: '20px' }}>
                <button onClick={onCancel} style={{ ...actionBtnStyle, backgroundColor: '#888' }}>Retake</button>
            </div>
        </div>
    );
});

ImageEditor.displayName = 'ImageEditor';
