/*  Visit my other projects on github  */
/* https://github.com/josipdrazin/html-slideshow-builder */
/* https://github.com/josipdrazin/npp-edge-dock */
/* https://github.com/josipdrazin/jn-npp-ui */
/* https://github.com/josipdrazin/npui-json-inspector */
/* https://github.com/josipdrazin/npui-outliner-ext */

(function(){
	var SketchTool = {
		panel: null,
		pad: null,

		toggle: function() {
			if (this.panel && !this.panel._destroyed) {
				this.panel.toggle();
				return;
			}
			var self = this;
			this.panel = new NPPUI.DockPanel({
				dockable: {
					name: "Quick Sketch Pad",
					docking: "floating"
				}
			});
			this.pad = new NPPUI.SketchPad(this.panel, {
				width: 560,
				height: 380,
				onCopyExit: function() {
					self.panel.hide();
				}
			});
		}
	};

	UserJN.registerTool("sketch", function() {
		SketchTool.toggle();
	});

})();
