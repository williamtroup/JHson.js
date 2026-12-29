/**
 * JHson.js
 * 
 * A JavaScript library for converting between HTML and JSON, with binding, templating, attributes, and CSS support.
 * 
 * @file        jhson.ts
 * @version     v2.5.0
 * @author      Bunoon
 * @license     MIT License
 * @copyright   Bunoon 2026
 */


import {
    type StringToJson,
    type BindingOptions,
    type ConfigurationOptions, 
    type HtmlProperties, 
    type JsonPropertyReplacer, 
    type IgnoreNodeCondition } from "./ts/type";

import {
    type PublicApi,
    type PublicApiHtml,
    type PublicApiJson } from "./ts/api";
    
import { Constant } from "./ts/constant"
import { Default } from "./ts/data/default";
import { DomElement } from "./ts/dom/dom";
import { Char, JsonValue, Value } from "./ts/data/enum";
import { Is } from "./ts/data/is";
import { Str } from "./ts/data/str";
import { Configuration } from "./ts/options/config";
import { Binding } from "./ts/options/binding";
import { Trigger } from "./ts/area/trigger";
import { DocumentElement } from "./ts/dom/document-element";


type WritingScope = {
    css: Record<string, string[]>;
    templateDataKeys: string[];
    templateDataKeysLength: number;
    templateDataKeysProcessed: string[];
};

type JsonProperties = {
    includeAttributes: boolean;
    includeDataAttributes: boolean;
    includeCssProperties: boolean;
    includeText: boolean;
    includeChildren: boolean;
    includeImagesAsBase64: boolean;
    friendlyFormat: boolean;
    indentSpaces: number;
    ignoreNodeTypes: string[];
    ignoreNodeCondition: IgnoreNodeCondition;
    ignoreCssProperties: string[];
    ignoreAttributes: string[];
    ignoreElementIds: string[];
    generateUniqueMissingIds: boolean;
    generateUniqueMissingNames: boolean;
    propertyReplacer: JsonPropertyReplacer;
};

type ElementObject = {
    nodeName: string;
    nodeValues: Record<string, any>;
};


( () : void => {
    // Variables: Configuration
    let _configurationOptions: ConfigurationOptions = {} as ConfigurationOptions;
    

    /*
     * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
     * Rendering
     * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
     */

    function render() : void {
        const tagTypes: string[] = _configurationOptions.domElementTypes as string[];
        const tagTypesLength: number = tagTypes.length;

        for ( let tagTypeIndex: number = 0; tagTypeIndex < tagTypesLength; tagTypeIndex++ ) {
            const domElements: HTMLCollectionOf<Element> = document.getElementsByTagName( tagTypes[ tagTypeIndex ] );
            const elements: HTMLElement[] = [].slice.call( domElements );
            const elementsLength: number = elements.length;

            for ( let elementIndex: number = 0; elementIndex < elementsLength; elementIndex++ ) {
                if ( !renderBindingElement( elements[ elementIndex ] ) ) {
                    break;
                }
            }
        }
    }

    function renderBindingElement( element: HTMLElement ) : boolean {
        let result: boolean = true;

        if ( Is.defined( element ) && element.hasAttribute( Constant.JHSON_JS_ATTRIBUTE_NAME ) ) {
            const bindingOptionsData: string = element.getAttribute( Constant.JHSON_JS_ATTRIBUTE_NAME )!;

            if ( Is.definedString( bindingOptionsData ) ) {
                const bindingOptions: StringToJson = Default.getObjectFromString( bindingOptionsData, _configurationOptions );

                if ( bindingOptions.parsed && Is.definedObject( bindingOptions.object ) ) {
                    renderElement( Binding.Options.getForNewInstance( bindingOptions.object, element, getDefaultHtmlProperties() ) );

                } else {
                    if ( !_configurationOptions.safeMode ) {
                        console.error( _configurationOptions.text!.attributeNotValidErrorText!.replace( "{{attribute_name}}", Constant.JHSON_JS_ATTRIBUTE_NAME ) );
                        result = false;
                    }
                }

            } else {
                if ( !_configurationOptions.safeMode ) {
                    console.error( _configurationOptions.text!.attributeNotSetErrorText!.replace( "{{attribute_name}}", Constant.JHSON_JS_ATTRIBUTE_NAME ) );
                    result = false;
                }
            }
        }

        return result;
    }

    function renderElement( bindingOptions: BindingOptions ) : void {
        Trigger.customEvent( bindingOptions.events!.onBeforeRender!, bindingOptions._currentView.element );

        const properties: HtmlProperties = getDefaultHtmlProperties( bindingOptions );

        writeHtml( bindingOptions._currentView.element, properties );

        Trigger.customEvent( bindingOptions.events!.onRenderComplete!, bindingOptions._currentView.element );
    }


    /*
     * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
     * JSON - Get
     * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
     */

    function getDefaultJsonProperties() : JsonProperties {
        return {
            includeAttributes: true,
            includeDataAttributes: true,
            includeCssProperties: false,
            includeText: true,
            includeChildren: true,
            includeImagesAsBase64: false,
            friendlyFormat: true,
            indentSpaces: 2,
            ignoreNodeTypes: [],
            ignoreNodeCondition: null!,
            ignoreCssProperties: [],
            ignoreAttributes: [],
            ignoreElementIds: [],
            generateUniqueMissingIds: false,
            generateUniqueMissingNames: false,
            propertyReplacer: null!
        } as JsonProperties;
    }

    function getJSON( element: HTMLElement, properties: JsonProperties ) : string {
        let result: string = Char.empty;

        if ( Is.definedObject( element ) ) {
            const resultJson: any = {};
            const elementJson: ElementObject = getElementObject( element, properties, {}, false );

            resultJson[ elementJson.nodeName ] = elementJson.nodeValues;

            if ( properties.friendlyFormat ) {
                result = JSON.stringify( resultJson, properties.propertyReplacer, properties.indentSpaces );
            } else {
                result = JSON.stringify( resultJson, properties.propertyReplacer );
            }
        }
        
        return result;
    }

    function getElementObject( element: HTMLElement, properties: JsonProperties, parentCssStyles: Record<string, string>, checkElementId: boolean = true ) : ElementObject {
        let result: ElementObject = null!;
        const nodeValues: Record<string, any> = {};

        if ( !checkElementId || ( !Is.definedString( element.id ) || properties.ignoreElementIds.indexOf( element.id ) === Value.notFound ) ) {
            const childrenLength: number = element.children.length;
            let childrenAdded: number = 0;

            if ( properties.includeAttributes ) {
                getElementAttributes( element, nodeValues, properties );
            }

            if ( properties.includeCssProperties ) {
                getElementCssProperties( element, nodeValues, properties, parentCssStyles );
            }

            if ( properties.includeChildren && childrenLength > 0 ) {
                childrenAdded = getElementChildren( element, nodeValues, childrenLength, properties, parentCssStyles );
            }

            if ( properties.includeText ) {
                getElementText( element, nodeValues, childrenAdded );
            }

            if ( Object.prototype.hasOwnProperty.call( nodeValues,  JsonValue.children ) && nodeValues[ JsonValue.children ].length === 0 ) {
                delete nodeValues[ JsonValue.children ];
            }

            result = {
                nodeName: element.nodeName.toLowerCase(),
                nodeValues: nodeValues,
            } as ElementObject;
        }

        return result;
    }

    function getElementAttributes( element: HTMLElement, result: Record<string, any>, properties: JsonProperties ) : void {
        const attributesLength: number = element.attributes.length;
        const attributesAvailable: string[] = [];

        if ( properties.includeText && element.nodeName.toLowerCase() === "textarea" ) {
            const textArea: HTMLTextAreaElement = element as HTMLTextAreaElement;

            if ( Is.defined( textArea.value ) ) {
                result[ JsonValue.text ] = textArea.value;
            }
        }

        for ( let attributeIndex: number = 0; attributeIndex < attributesLength; attributeIndex++ ) {
            const attribute: Attr = element.attributes[ attributeIndex ];

            if ( Is.definedString( attribute.nodeName ) && properties.ignoreAttributes.indexOf( attribute.nodeName ) === Value.notFound ) {
                if ( properties.includeDataAttributes || !attribute.nodeName.startsWith( Char.dataAttributeStart ) ) {
                    const resultName: string = `${JsonValue.attribute}${attribute.nodeName}`;

                    if ( !properties.includeCssProperties || attribute.nodeName !== "style" ) {
                        if ( element.nodeName.toLowerCase() === "img" && attribute.nodeName === "src" && properties.includeImagesAsBase64 ) {
                            result[ resultName ] = getBase64FromImageUrl( element as HTMLImageElement );
                        } else {
                            result[ resultName ] = attribute.nodeValue;
                        }
    
                        attributesAvailable.push( attribute.nodeName );
                    }
                }
            }
        }

        if ( properties.generateUniqueMissingIds && attributesAvailable.indexOf( Char.id ) === Value.notFound && properties.ignoreAttributes.indexOf( Char.id ) === Value.notFound ) {
            result[ `${JsonValue.attribute}${Char.id}` ] = crypto.randomUUID();
        }

        if ( properties.generateUniqueMissingNames && attributesAvailable.indexOf( Char.name ) === Value.notFound && properties.ignoreAttributes.indexOf( Char.name ) === Value.notFound ) {
            result[ `${JsonValue.attribute}${Char.name}` ] = crypto.randomUUID();
        }
    }

    function getElementCssProperties( element: HTMLElement, result: Record<string, any>, properties: JsonProperties, parentCssStyles: Record<string, string> ) : void {
        const computedStyles: CSSStyleDeclaration = getComputedStyle( element );
        const computedStylesLength: number = computedStyles.length;

        for ( let cssComputedStyleIndex: number = 0; cssComputedStyleIndex < computedStylesLength; cssComputedStyleIndex++ ) {
            const cssComputedStyleName: string = computedStyles[ cssComputedStyleIndex ];

            if ( properties.ignoreCssProperties.indexOf( cssComputedStyleName ) === Value.notFound ) {
                const cssComputedStyleNameStorage: string = `${JsonValue.cssStyle}${cssComputedStyleName}`;
                const cssComputedValue: string = computedStyles.getPropertyValue( cssComputedStyleName );

                if ( !Object.prototype.hasOwnProperty.call( parentCssStyles,  cssComputedStyleNameStorage ) || parentCssStyles[ cssComputedStyleNameStorage ] !== cssComputedValue ) {
                    result[ cssComputedStyleNameStorage ] = cssComputedValue;
                    parentCssStyles[ cssComputedStyleNameStorage ] = result[ cssComputedStyleNameStorage ];
                }
            }
        }
    }

    function getElementChildren( element: HTMLElement, result: Record<string, any>, childrenLength: number, properties: JsonProperties, parentCssStyles: Record<string, string> ) : number {
        let totalChildren: number = 0;
        
        result[ JsonValue.children ] = [];

        for ( let childrenIndex: number = 0; childrenIndex < childrenLength; childrenIndex++ ) {
            const child: HTMLElement = element.children[ childrenIndex ] as HTMLElement;
            const childElementData: ElementObject = getElementObject( child, properties, getParentCssStylesCopy( parentCssStyles ) );
            let addChild: boolean = false;

            if ( Is.definedObject( childElementData ) ) {
                if ( _configurationOptions.formattingNodeTypes.indexOf( childElementData.nodeName ) > Value.notFound ) {
                    totalChildren++;
                } else {

                    if ( properties.ignoreNodeTypes.indexOf( childElementData.nodeName ) === Value.notFound ) {
                        if ( !Is.definedFunction( properties.ignoreNodeCondition ) || !properties.ignoreNodeCondition( child ) ) {
                            addChild = true;
                            totalChildren++;
                        }
                    }
                }
            }

            if ( addChild ) {
                const childJson: Record<string, any> = {} as Record<string, any>;
                childJson[ childElementData.nodeName ] = childElementData.nodeValues;

                result[ JsonValue.children ].push( childJson );
            }
        }

        return totalChildren;
    }

    function getElementText( element: HTMLElement, result: Record<string, any>, childrenAdded: number ) : void {
        if ( Is.definedString( element.innerText ) ) {
            if ( childrenAdded > 0 && Object.prototype.hasOwnProperty.call( result,  JsonValue.children ) && result[ JsonValue.children ].length === 0 ) {
                result[ JsonValue.text ] = element.innerHTML;
            } else if ( element.children.length === 0 || element.innerText.trim() === element.innerHTML.trim() ) {
                result[ JsonValue.text ] = element.innerText;
            }
        }
    }

    function getParentCssStylesCopy( parentCssStyles: Record<string, string> ) : Record<string, string> {
        const copy: Record<string, string> = {};

        for ( const cssStyleName in parentCssStyles ) {
            if ( Object.prototype.hasOwnProperty.call( parentCssStyles,  cssStyleName ) ) {
                copy[ cssStyleName ] = parentCssStyles[ cssStyleName ];
            }
        }

        return copy;
    }

    function getBase64FromImageUrl( image: HTMLImageElement ) : string {
        const canvas: HTMLCanvasElement = DomElement.createWithNoContainer( "canvas" ) as HTMLCanvasElement;
        canvas.width = image.width;
        canvas.height = image.height;

        const context: CanvasRenderingContext2D = canvas.getContext( "2d" )!;
        context.drawImage( image, 0, 0, image.width, image.height );

        const dataURL: string = canvas.toDataURL();

        return dataURL;
    }


    /*
     * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
     * JSON - Write HTML
     * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
     */

    function getDefaultHtmlProperties( bindingOptions: BindingOptions = null! ) : HtmlProperties {
        const isBindingOptionsSet: boolean = Is.definedObject( bindingOptions );

        return {
            json: isBindingOptionsSet ? bindingOptions.json : Char.empty,
            templateData: isBindingOptionsSet ? bindingOptions.templateData : {},
            removeOriginalAttributes: isBindingOptionsSet ? bindingOptions.removeOriginalAttributes : true,
            removeOriginalDataAttributes: isBindingOptionsSet ? bindingOptions.removeOriginalDataAttributes : true,
            clearOriginalHTML: isBindingOptionsSet ? bindingOptions.clearOriginalHTML : true,
            addCssToHead: isBindingOptionsSet ? bindingOptions.addCssToHead : false,
            clearCssFromHead: isBindingOptionsSet ? bindingOptions.clearCssFromHead : false,
            logTemplateDataWarnings: isBindingOptionsSet ? bindingOptions.logTemplateDataWarnings : false,
            addAttributes: isBindingOptionsSet ? bindingOptions.addAttributes : true,
            addDataAttributes: isBindingOptionsSet ? bindingOptions.addDataAttributes : true,
            addCssProperties: isBindingOptionsSet ? bindingOptions.addCssProperties : true,
            addText: isBindingOptionsSet ? bindingOptions.addText : true,
            addChildren: isBindingOptionsSet ? bindingOptions.addChildren : true,
            insertBefore: isBindingOptionsSet ? bindingOptions.insertBefore : false
        } as HtmlProperties;
    }

    function getHtml( properties: HtmlProperties ) : HTMLElement {
        let result: HTMLElement = null!;

        if ( Is.definedString( properties.json ) ) {
            const convertedJsonObject: StringToJson = Default.getObjectFromString( properties.json, _configurationOptions );

            for ( const key in convertedJsonObject.object ) {
                result = DomElement.createWithNoContainer( key );
                break;
            }

            if ( Is.defined( result ) ) {
                writeHtml( result, properties, convertedJsonObject );
            }
        }

        return result;
    }

    function writeHtml( element: HTMLElement, properties: HtmlProperties, overrideConvertedJsonObject: StringToJson = null! ) : PublicApi {
        if ( Is.definedObject( element ) && Is.definedString( properties.json ) ) {
            let convertedJsonObject: StringToJson = overrideConvertedJsonObject;

            if ( !Is.definedObject( convertedJsonObject ) ) {
                convertedJsonObject = Default.getObjectFromString( properties.json, _configurationOptions )
            }

            const writingScope: WritingScope = {
                css: {},
                templateDataKeys: [],
                templateDataKeysLength: 0,
                templateDataKeysProcessed: []
            } as WritingScope;

            if ( convertedJsonObject.parsed && Is.definedObject( convertedJsonObject.object ) ) {
                if ( properties.clearCssFromHead ) {
                    clearCssStyleTagsFromHead();
                }
    
                if ( Is.definedObject( properties.templateData ) ) {
                    setupWritingScopeTemplateDataKeys( properties, writingScope );
                }

                for ( const key in convertedJsonObject.object ) {
                    if ( key === element.nodeName.toLowerCase() ) {
                        let insertBefore: HTMLElement = null!;

                        if ( properties.removeOriginalAttributes ) {
                            const attributesLength: number = element.attributes.length;

                            const attributeNames: string[] = [];

                            for ( let attributeIndex: number = 0; attributeIndex < attributesLength; attributeIndex++ ) {
                                attributeNames.push( element.attributes[ attributeIndex ].name );
                            }

                            for ( let attributeIndex: number = 0; attributeIndex < attributesLength; attributeIndex++ ) {
                                const attributeName: string = attributeNames[ attributeIndex ];

                                if ( properties.removeOriginalDataAttributes || !attributeName.startsWith( Char.dataAttributeStart ) ) {
                                    element.removeAttribute( attributeName );
                                }
                            }
                        }

                        if ( properties.clearOriginalHTML ) {
                            element.innerHTML = Char.empty;
                        } else if ( properties.insertBefore && element.children.length > 0 ) {
                            insertBefore = element.children[ 0 ] as HTMLElement;
                        }

                        writeNode( element, convertedJsonObject.object[ key ], properties, writingScope, insertBefore );
                        break;
                    }
                }

                processRemainingVariablesForDefaults( element );

                if ( properties.addCssToHead ) {
                    writeCssStyleTag( writingScope );
                }
    
                if ( properties.logTemplateDataWarnings ) {
                    checkedForUnusedTemplateData( writingScope );
                }
            }
        }

        return _public;
    }

    function setupWritingScopeTemplateDataKeys( properties: HtmlProperties, writingScope: WritingScope ) : void {
        for ( const templateDataKey in properties.templateData ) {
            if ( Object.prototype.hasOwnProperty.call( properties.templateData,  templateDataKey ) ) {
                writingScope.templateDataKeys.push( templateDataKey );
            }
        }

        writingScope.templateDataKeys = writingScope.templateDataKeys.sort( function( keyA: string, keyB: string ) {
            return keyB.length - keyA.length;
        } );

        writingScope.templateDataKeysLength = writingScope.templateDataKeys.length;
    }

    function writeNode( element: HTMLElement, jsonObject: any, properties: HtmlProperties, writingScope: WritingScope, insertBefore: HTMLElement ) : void {
        const cssStyles: string[] = [];

        for ( const jsonKey in jsonObject ) {
            if ( Str.startsWithAnyCase( jsonKey, JsonValue.attribute ) ) {
                if ( properties.addAttributes ) {
                    const attributeName: string = jsonKey.replace( JsonValue.attribute, Char.empty );

                    if ( properties.addDataAttributes || !attributeName.startsWith( Char.dataAttributeStart ) ) {
                        const attributeValue: string = jsonObject[ jsonKey ];

                        element.setAttribute( attributeName, attributeValue );
                    }
                }

            } else if ( Str.startsWithAnyCase( jsonKey, JsonValue.cssStyle ) ) {
                if ( properties.addCssProperties ) {
                    const cssStyleName: string = jsonKey.replace( JsonValue.cssStyle, Char.empty );

                    if ( !properties.addCssToHead ) {
                        element.style.setProperty( cssStyleName, jsonObject[ jsonKey ] );
                    } else {
                        cssStyles.push( `${cssStyleName}:${jsonObject[jsonKey]};` );
                    }
                }

            } else if ( jsonKey === JsonValue.text ) {
                if ( properties.addText ) {
                    writeElementTextAndTemplateData( element, jsonObject[ jsonKey ], properties, writingScope );
                }

            } else if ( jsonKey === JsonValue.children ) {
                if ( properties.addChildren ) {
                    const childrenLength: number = jsonObject[ jsonKey ].length;

                    for ( let childrenIndex: number = 0; childrenIndex < childrenLength; childrenIndex++ ) {
                        const childJson: any = jsonObject[ jsonKey ][ childrenIndex ];
    
                        for ( const childJsonKey in childJson ) {
                            if ( Object.prototype.hasOwnProperty.call( childJson,  childJsonKey ) ) {
                                const childElement: HTMLElement = DomElement.create( element, childJsonKey.toLowerCase(), insertBefore );
    
                                writeNode( childElement, childJson[ childJsonKey ], properties, writingScope, null! );
                            }
                        }
                    }
                }
            }
        }

        if ( cssStyles.length > 0 ) {
            storeCssStyles( element, cssStyles, writingScope );
        } 
    }

    function writeElementTextAndTemplateData( element: HTMLElement, value: string, properties: HtmlProperties, writingScope: WritingScope ) : void {
        element.innerHTML = value;

        if ( writingScope.templateDataKeysLength > 0 ) {
            for ( let templateDataKeyIndex: number = 0; templateDataKeyIndex <  writingScope.templateDataKeysLength; templateDataKeyIndex++ ) {
                let templateDataKey: string = writingScope.templateDataKeys[ templateDataKeyIndex ];

                if ( Object.prototype.hasOwnProperty.call( properties.templateData,  templateDataKey ) ) {
                    const templateDataKeyReplacement: string = properties.templateData[ templateDataKey ];

                    if ( element.innerHTML.indexOf( templateDataKey ) > Value.notFound ) {
                        element.innerHTML = Str.replaceAll( element.innerHTML, templateDataKey, templateDataKeyReplacement );

                        if ( writingScope.templateDataKeysProcessed.indexOf( templateDataKey ) === Value.notFound ) {
                            writingScope.templateDataKeysProcessed.push( templateDataKey );
                        }

                    } else {
                        templateDataKey = `${templateDataKey.replace( Char.variableEnd, Char.empty )}${Char.space}${Char.variableDefault}`;

                        const startIndex: number = element.innerHTML.indexOf( templateDataKey );

                        if ( startIndex > Value.notFound ) {
                            const endIndex: number = element.innerHTML.indexOf( Char.variableEnd, startIndex );

                            if ( endIndex > Value.notFound ) {
                                const variable: string = element.innerHTML.substring( startIndex, endIndex + Char.variableEnd.length );
                                
                                element.innerHTML = Str.replaceAll( element.innerHTML, variable, templateDataKeyReplacement );
                            }
                        }
                    }
                }
            }
        }
    }

    function storeCssStyles( element: HTMLElement, cssStyles: string[], writingScope: WritingScope ) : void {
        let identifier: string;

        if ( Is.definedString( element.className ) ) {
            const classNameParts: string[] = element.className.split( Char.space );

            identifier = `${element.nodeName.toLowerCase()}.${classNameParts[0]} {`;
        } else {

            if ( !Is.definedString( element.id ) ) {
                element.id = crypto.randomUUID();
            }

            identifier = `#${element.id} {`;
        }

        let cssLines: string[] = [];
        cssLines.push( identifier );
        cssLines = cssLines.concat( cssStyles );
        cssLines.push( "}" );

        writingScope.css[ crypto.randomUUID() ] = cssLines;
    }

    function writeCssStyleTag( writingScope: WritingScope ) : void {
        const head: HTMLElement = document.getElementsByTagName( "head" )[ 0 ];
        let cssLines: string[] = [];

        for ( const elementId in writingScope.css ) {
            if ( Object.prototype.hasOwnProperty.call( writingScope.css,  elementId ) ) {
                cssLines = cssLines.concat( writingScope.css[ elementId ] );
            }
        }

        const style: HTMLStyleElement = DomElement.create( head, "style" ) as HTMLStyleElement;
        style.appendChild( document.createTextNode( cssLines.join( Char.newLine ) ) );
    }

    function clearCssStyleTagsFromHead() : void {
        const styles: HTMLElement[] = [].slice.call( document.getElementsByTagName( "style" ) );
        const stylesLength: number = styles.length;

        for ( let styleIndex: number = 0; styleIndex < stylesLength; styleIndex++ ) {
            styles[ styleIndex ].parentNode!.removeChild( styles[ styleIndex ] );
        }
    }

    function checkedForUnusedTemplateData( writingScope: WritingScope ) : void {
        const templateDataKeysProcessedLength: number = writingScope.templateDataKeysProcessed.length;

        if ( writingScope.templateDataKeysLength > templateDataKeysProcessedLength ) {
            for ( let templateDataKeyIndex: number = 0; templateDataKeyIndex < writingScope.templateDataKeysLength; templateDataKeyIndex++ ) {
                const templateDataKey: string = writingScope.templateDataKeys[ templateDataKeyIndex ];

                if ( writingScope.templateDataKeysProcessed.indexOf( templateDataKey ) === Value.notFound ) {
                    console.warn( _configurationOptions.text!.variableWarningText!.replace( "{{variable_name}}", templateDataKey ) );
                }
            }
        }
    }

    function processRemainingVariablesForDefaults( element: HTMLElement ) : void {
        const remainingVariables: string[] = Str.getTemplateVariables( element.innerHTML );
        const remainingVariablesLength: number = remainingVariables.length;
        
        for ( let remainingVariableIndex: number = 0; remainingVariableIndex < remainingVariablesLength; remainingVariableIndex++ ) {
            const variable: string = remainingVariables[ remainingVariableIndex ];

            if ( variable.indexOf( Char.variableDefault ) > Value.notFound ) {
                const defaultValue: string = variable
                    .replace( Char.variableStart, Char.empty )
                    .replace( Char.variableEnd, Char.empty )
                    .split( Char.variableDefault )[ 1 ];

                if ( Is.definedString( defaultValue ) ) {
                    element.innerHTML = element.innerHTML.replace( variable, defaultValue.trim() );
                }
            }
        }
    }


	/*
	 * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
	 * Public API Functions:
	 * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
	 */

    const _public: PublicApi = {
        /*
         * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
         * Public API Functions:  JSON
         * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
         */

        json: () : PublicApiJson => {
            const properties: JsonProperties = getDefaultJsonProperties();

            const scope: PublicApiJson = {
                includeAttributes: ( flag: boolean ) : PublicApiJson => {
                    properties.includeAttributes = Default.getBoolean( flag, properties.includeAttributes );

                    return scope;
                },

                includeDataAttributes: ( flag: boolean ) : PublicApiJson => {
                    properties.includeDataAttributes = Default.getBoolean( flag, properties.includeDataAttributes );

                    return scope;
                },

                includeCssProperties: ( flag: boolean ) : PublicApiJson => {
                    properties.includeCssProperties = Default.getBoolean( flag, properties.includeCssProperties );

                    return scope;
                },

                includeText: ( flag: boolean ) : PublicApiJson => {
                    properties.includeText = Default.getBoolean( flag, properties.includeText );

                    return scope;
                },

                includeChildren: ( flag: boolean ) : PublicApiJson => {
                    properties.includeChildren = Default.getBoolean( flag, properties.includeChildren );

                    return scope;
                },

                includeImagesAsBase64: ( flag: boolean ) : PublicApiJson => {
                    properties.includeImagesAsBase64 = Default.getBoolean( flag, properties.includeImagesAsBase64 );

                    return scope;
                },

                friendlyFormat: ( flag: boolean ) : PublicApiJson => {
                    properties.friendlyFormat = Default.getBoolean( flag, properties.friendlyFormat );

                    return scope;
                },

                indentSpaces: ( spaces: number ) : PublicApiJson => {
                    properties.indentSpaces = Default.getNumber( spaces, properties.indentSpaces );

                    return scope;
                },

                ignoreNodeTypes: ( types: string[] | string ) : PublicApiJson => {
                    properties.ignoreNodeTypes = Default.getStringOrArray( types, properties.ignoreNodeTypes );

                    return scope;
                },

                ignoreNodeCondition: ( func: IgnoreNodeCondition ) : PublicApiJson => {
                    properties.ignoreNodeCondition = Default.getFunction( func, properties.ignoreNodeCondition );

                    return scope;
                },

                ignoreCssProperties: ( cssProperties: string[] | string ) : PublicApiJson => {
                    properties.ignoreCssProperties = Default.getStringOrArray( cssProperties, properties.ignoreCssProperties );

                    return scope;
                },

                ignoreAttributes: ( attributes: string[] | string ) : PublicApiJson => {
                    properties.ignoreAttributes = Default.getStringOrArray( attributes, properties.ignoreAttributes );

                    return scope;
                },

                ignoreElementIds: ( ids: string[] | string ) : PublicApiJson => {
                    properties.ignoreElementIds = Default.getStringOrArray( ids, properties.ignoreElementIds );

                    return scope;
                },

                generateUniqueMissingIds: ( flag: boolean ) : PublicApiJson => {
                    properties.generateUniqueMissingIds = Default.getBoolean( flag, properties.generateUniqueMissingIds );

                    return scope;
                },

                generateUniqueMissingNames: ( flag: boolean ) : PublicApiJson => {
                    properties.generateUniqueMissingNames = Default.getBoolean( flag, properties.generateUniqueMissingNames );

                    return scope;
                },

                propertyReplacer: ( func: JsonPropertyReplacer ) : PublicApiJson => {
                    properties.propertyReplacer = Default.getFunction( func, properties.propertyReplacer );

                    return scope;
                },

                get: ( element: HTMLElement ) : string => {
                    return getJSON( element, properties );
                },

                getVariables: ( json: string ) : string[] => {
                    return Str.getTemplateVariables( json );
                }
            };

            return scope;
        },


        /*
         * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
         * Public API Functions:  HTML
         * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
         */

        html: function () : PublicApiHtml {
            const properties: HtmlProperties = getDefaultHtmlProperties();

            const scope: PublicApiHtml = {
                json: ( json: string ) : PublicApiHtml => {
                    properties.json = Default.getString( json, properties.json );

                    return scope;
                },

                templateData: ( templateData: Record<string, string> ) : PublicApiHtml => {
                    properties.templateData = Default.getObject( templateData, properties.templateData );

                    return scope;
                },

                removeOriginalAttributes: ( flag: boolean ) : PublicApiHtml => {
                    properties.removeOriginalAttributes = Default.getBoolean( flag, properties.removeOriginalAttributes );

                    return scope;
                },

                removeOriginalDataAttributes: ( flag: boolean ) : PublicApiHtml => {
                    properties.removeOriginalDataAttributes = Default.getBoolean( flag, properties.removeOriginalDataAttributes );

                    return scope;
                },

                clearOriginalHTML: ( flag: boolean ) : PublicApiHtml => {
                    properties.clearOriginalHTML = Default.getBoolean( flag, properties.clearOriginalHTML );

                    return scope;
                },

                addCssToHead: ( flag: boolean ) : PublicApiHtml => {
                    properties.addCssToHead = Default.getBoolean( flag, properties.addCssToHead );

                    return scope;
                },

                clearCssFromHead: ( flag: boolean ) : PublicApiHtml => {
                    properties.clearCssFromHead = Default.getBoolean( flag, properties.clearCssFromHead );

                    return scope;
                },

                logTemplateDataWarnings: ( flag: boolean ) : PublicApiHtml => {
                    properties.logTemplateDataWarnings = Default.getBoolean( flag, properties.logTemplateDataWarnings );

                    return scope;
                },

                addAttributes: ( flag: boolean ) : PublicApiHtml => {
                    properties.addAttributes = Default.getBoolean( flag, properties.addAttributes );

                    return scope;
                },

                addDataAttributes: ( flag: boolean ) : PublicApiHtml => {
                    properties.addDataAttributes = Default.getBoolean( flag, properties.addDataAttributes );

                    return scope;
                },

                addCssProperties: ( flag: boolean ) : PublicApiHtml => {
                    properties.addCssProperties = Default.getBoolean( flag, properties.addCssProperties );

                    return scope;
                },

                addText: ( flag: boolean ) : PublicApiHtml => {
                    properties.addText = Default.getBoolean( flag, properties.addText );

                    return scope;
                },

                addChildren: ( flag: boolean ) : PublicApiHtml => {
                    properties.addChildren = Default.getBoolean( flag, properties.addChildren );

                    return scope;
                },

                insertBefore: ( flag: boolean ) : PublicApiHtml => {
                    properties.insertBefore = Default.getBoolean( flag, properties.insertBefore );

                    return scope;
                },

                write: ( element: HTMLElement ) : PublicApi => {
                    return writeHtml( element, properties );
                },

                get: () : HTMLElement => {
                    return getHtml( properties );
                },

                getVariables: ( element: HTMLElement ) : string[] => {
                    let result: string[] = [];

                    if ( Is.definedObject( element ) ) {
                        result = Str.getTemplateVariables( element.innerHTML );
                    }
                    
                    return result;
                }
            };

            return scope;
        },


        /*
         * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
         * Public API Functions:  Rendering
         * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
         */

        render: ( element: HTMLElement, bindingOptions: BindingOptions ) : PublicApi => {
            if ( Is.definedObject( element ) && Is.definedObject( bindingOptions ) ) {
                renderElement( Binding.Options.getForNewInstance( bindingOptions, element, getDefaultHtmlProperties() ) );
            }
    
            return _public;
        },

        renderAll: () : PublicApi => {
            render();

            return _public;
        },


        /*
         * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
         * Public API Functions:  Configuration
         * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
         */

        setConfiguration: ( configurationOptions: ConfigurationOptions ) : PublicApi => {
            if ( Is.definedObject( configurationOptions ) ) {
                const existingConfigurationOptions: ConfigurationOptions = _configurationOptions;
                let configurationOptionsHaveChanged: boolean = false;
            
                for ( const propertyName in configurationOptions ) {
                    if ( Object.prototype.hasOwnProperty.call( configurationOptions, propertyName ) && Object.prototype.hasOwnProperty.call( existingConfigurationOptions, propertyName ) && existingConfigurationOptions[ propertyName ] !== configurationOptions[ propertyName ] ) {
                        existingConfigurationOptions[ propertyName ] = configurationOptions[ propertyName ];
                        configurationOptionsHaveChanged = true;
                    }
                }
        
                if ( configurationOptionsHaveChanged ) {
                    _configurationOptions = Configuration.Options.get( existingConfigurationOptions );
                }
            }
    
            return _public;
        },


        /*
         * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
         * Public API Functions:  Additional Data
         * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
         */

        getVersion: () : string => {
            return "2.5.0";
        }
    };

    
    /*
     * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
     * Initialize JHson.js
     * ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
     */

    ( () : void => {
        _configurationOptions = Configuration.Options.get();
        
        DocumentElement.onContentLoaded( () : void => render() );

        if ( !Is.defined( window.$jhson ) ) {
            window.$jhson = _public;
        }
    } )();
} )();