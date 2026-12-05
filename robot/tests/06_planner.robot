*** Settings ***
Documentation     Planner (beta) foundations: hidden by default, shown only with a ?beta= feature flag.
Resource          ../resources/common.resource
Suite Setup       Open Test Browser
Suite Teardown    Close All Browsers
Test Setup        Reset App
Test Timeout      60s
Force Tags        planner

*** Test Cases ***
The Planner Is Hidden By Default
    Log In Successfully
    Element Should Not Be Visible    id:plannerTab

A Beta Flag Shows The Planner Tab
    Go To    ${BASE_URL}/index.html?beta=plannerProbability
    Wait Until Element Is Visible    id:authScreen
    Log In Successfully
    Element Should Be Visible    id:plannerTab
    Open Tab    planner
    Element Should Be Visible    id:plannerEmpty

Unknown Beta Flags Are Ignored
    Go To    ${BASE_URL}/index.html?beta=notAFeature
    Wait Until Element Is Visible    id:authScreen
    Log In Successfully
    Element Should Not Be Visible    id:plannerTab
