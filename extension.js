const vscode = require('vscode');
const fs = require('fs')

/**
 * The path in the project's directory to folder of all tests' cases
 */
const TEST_CASES_PATH = 'tests/test_cases/';

/**
 * Activates the extension.
 * 
 * Registers the command with next functionality:
 * On invocation it shows the input box for getting a name of test's case.
 * Then we invoke {@link createTestCase creating function}. 
 * 
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
	const disposable = vscode.commands.registerCommand('tests-cases-creator.createTestCase', () => {
		var inputBoxOptions = { title: "Write a name of test's case" };
		var inputBox = vscode.window.showInputBox(inputBoxOptions);

		inputBox.then((input) => {
			if (input == undefined) return;

			createTestCase(input);
		});
	});

	context.subscriptions.push(disposable);
}

/**
 * Deactivates the extension.
 * 
 * Now there're nothing to do.
 */
function deactivate() { }

/**
 * Creates a system of files for test's case. Also filling the files with values.
 * 
 * Creating test's cases is only available in opened folder.
 * The files' system is located in path '<project-dir>/tests/test_cases/<case name>
 * There will be created 2 files: 'input.txt' and 'expected.txt'
 * 
 * @param {string} caseName The name of the test's case (<case name> from the path)
 */
function createTestCase(caseName) {
	if (vscode.workspace.workspaceFolders == undefined) {
		vscode.window.showErrorMessage('Open a folder to create a test\'s case file!');
		return;
	}

	const wsPath = vscode.workspace.workspaceFolders[0].uri.fsPath;
	const directoryUri = vscode.Uri.file(wsPath + '/' + TEST_CASES_PATH + caseName + '/');

	vscode.workspace.fs.createDirectory(directoryUri);

	createInputAndExpectedFilesIfNotExists(directoryUri);
	editExistingCase(directoryUri, caseName);
}

/**
 * Shows a webview panel for editing 'input.txt' and 'expected.txt'.
 * 
 * Also sets a listener for receiving messages from the panel.
 * Available command: 'clicked' (is handling {@link runClickedCommand here}).
 * 
 * @param {vscode.Uri} directoryUri URI of the test's case's directory
 * @param {string} caseName The name of the test's case
 */
function editExistingCase(directoryUri, caseName) {
	readDataFromCase(caseName).then((testData) => {
		const panel = createWebviewPanelForInput(testData, caseName);

		panel.webview.onDidReceiveMessage(
			message => {
				switch (message.command) {
					case 'clicked':
						runClickedCommand(message, directoryUri);
						return;
					default:
						console.error("ERROR: Received wrong command's type after button click");
						return;
				}
			}
		);
	});
}

/**
 * Creates the 'input.txt' and 'expected.txt' files in test's case's directory.
 * 
 * Doesn't overwrite existing files.
 * 
 * @param {vscode.Uri} directoryUri URI of the test's case's directory
 */
function createInputAndExpectedFilesIfNotExists(directoryUri) {
	var inputUri = vscode.Uri.joinPath(directoryUri, 'input.txt');
	var expectedUri = vscode.Uri.joinPath(directoryUri, 'expected.txt');

	var wsEdit = new vscode.WorkspaceEdit();
	wsEdit.createFile(inputUri, { ignoreIfExists: true });
	wsEdit.createFile(expectedUri, { ignoreIfExists: true });
	vscode.workspace.applyEdit(wsEdit);
}

/**
 * Handles 'clicked' command: writes received data to files.
 * 
 * @param {Object} command Exactly 'clicked' command with structure: {command, text: {input, expected}}
 * @param {vscode.Uri} directoryUri URI of the test's case's directory
 */
function runClickedCommand(command, directoryUri) {
	var inputUri = vscode.Uri.joinPath(directoryUri, 'input.txt');
	var expectedUri = vscode.Uri.joinPath(directoryUri, 'expected.txt');

	vscode.workspace.fs.writeFile(inputUri, new Uint8Array(Buffer.from(command.text.input)));
	vscode.workspace.fs.writeFile(expectedUri, new Uint8Array(Buffer.from(command.text.expected)));
}

/**
 * Creates {@link vscode.WebviewPanel panel} with HTML-page of editing data.
 * 
 * Sets the ID of panel to 'testsCaseInput_<case-name>', the tab name to 
 * 'Input for test's case "<case-name>"'. Enables scripts in HTML.
 * Opens the panel beside main workspace.
 * 
 * On any view state's changes it reads data from files and sends it to panel for updating.
 * 
 * @param {Object} testData Current values of files for writing in input and expected area ({input, expected})
 * @param {string} caseName The name of the test's case
 * 
 * @returns {vscode.WebviewPanel} Webview panel with text areas for input and expected data.
 */
function createWebviewPanelForInput(testData, caseName) {
	const panel = vscode.window.createWebviewPanel(
		'testsCaseInput_' + caseName,
		'Input for test\'s case \"' + caseName + '\"',
		vscode.ViewColumn.Beside,
		{ enableScripts: true }
	);

	panel.webview.html = getWebviewContext(testData);

	panel.onDidChangeViewState((event) => {
		readDataFromCase(caseName).then((data) => {
			var message = { command: 'dataUpdate', text: data };
			event.webviewPanel.webview.postMessage(message);
		});
	})

	return panel;
}

/**
 * Reads 'input.txt' and 'expected.txt' files.
 * 
 * If files don't exist, returns empty string for it ('').
 * 
 * @param {string} caseName The name of the test's case
 * 
 * @returns {Promise<Object>} Test's data: values of files ({input, expected})
 */
async function readDataFromCase(caseName) {
	const wsPath = vscode.workspace.workspaceFolders[0].uri.fsPath;
	const directoryUri = vscode.Uri.file(wsPath + '/' + TEST_CASES_PATH + caseName + '/');

	var inputUri = vscode.Uri.joinPath(directoryUri, 'input.txt');
	var expectedUri = vscode.Uri.joinPath(directoryUri, 'expected.txt');

	var inputData = new Promise((resolve) => resolve(""));
	var expectedData = new Promise((resolve) => resolve(""));

	if (fs.existsSync(inputUri.path)) inputData = vscode.workspace.fs.readFile(inputUri);
	if (fs.existsSync(expectedUri.path)) expectedData = vscode.workspace.fs.readFile(expectedUri);

	const data = await Promise.all([inputData, expectedData]);

	var result = { input: '', expected: '' };

	var decoder = new TextDecoder();
	if (data[0] != '') result.input = decoder.decode(data[0]);
	if (data[1] != '') result.expected = decoder.decode(data[1]);

	return result;
}

/**
 * Returns a prepared HTML-page for data entry.
 * 
 * Fills text areas with data from {@link testData testData} object.
 * Sends 'clicked' command on button's click, return the object with gotten data.
 * Waits for the command 'dataUpdate' to update values of text areas.
 * 
 * @param {Object} testData Current values of files for writing in input and expected area ({input, expected})
 * 
 * @returns {string} HTML-page with text areas for input and expected data
 */
function getWebviewContext(testData) {
	return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cat Coding</title>
</head>
<body class="vscode-dark">
	<script>
		const vscode = acquireVsCodeApi();

		function submit() {
			vscode.postMessage({ 
					command: 'clicked', 
				  	text: {
						input: document.getElementById('input').value,
						expected: document.getElementById('expected').value
					}
			});
		}

		window.addEventListener('message', event => {
            const message = event.data;

            switch (message.command) {
                case 'dataUpdate':
                    document.getElementById('input').value = message.text.input;
					document.getElementById('expected').value = message.text.expected;
                    break;
            }
        });
  	</script>
	<div class="main">
		<p>Write input data:</p>
		<textarea id="input" style="width:100%;height:200px">${testData.input}</textarea>
		<p>Write expected data:</p>
		<textarea id="expected" style="width:100%;height:200px">${testData.expected}</textarea>
		<button onclick="submit()" id="but">OK</button>
	</div>
</body>
</html>
`;
}

module.exports = {
	activate,
	deactivate
}
