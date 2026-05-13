# Graph Report - pending folders excluding server/uploads and server/src  (2026-05-13)

## Corpus Check
- Large corpus: 320 files · ~106,387 words. Semantic extraction will be expensive (many Claude tokens). Consider running on a subfolder, or use --no-semantic to run AST-only.

## Summary
- 615 nodes · 1125 edges · 33 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 14 edges (avg confidence: 0.77)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Chat Message UI|Chat Message UI]]
- [[_COMMUNITY_App Shell Navigation|App Shell Navigation]]
- [[_COMMUNITY_Chat Document Selector|Chat Document Selector]]
- [[_COMMUNITY_Project Documentation|Project Documentation]]
- [[_COMMUNITY_Document Upload UI|Document Upload UI]]
- [[_COMMUNITY_Client App Bootstrap|Client App Bootstrap]]
- [[_COMMUNITY_Auth UI|Auth UI]]
- [[_COMMUNITY_Document Filters UI|Document Filters UI]]
- [[_COMMUNITY_Documents Table|Documents Table]]
- [[_COMMUNITY_Document Badges Sheet|Document Badges Sheet]]
- [[_COMMUNITY_Shared Button UI|Shared Button UI]]
- [[_COMMUNITY_Chat Conversation UI|Chat Conversation UI]]
- [[_COMMUNITY_Shared Primitive UI|Shared Primitive UI]]
- [[_COMMUNITY_Menubar UI|Menubar UI]]
- [[_COMMUNITY_Carousel UI|Carousel UI]]
- [[_COMMUNITY_OCR Service|OCR Service]]
- [[_COMMUNITY_Chart UI|Chart UI]]
- [[_COMMUNITY_Context Menu UI|Context Menu UI]]
- [[_COMMUNITY_Alert Dialog UI|Alert Dialog UI]]
- [[_COMMUNITY_Breadcrumb UI|Breadcrumb UI]]
- [[_COMMUNITY_Drawer UI|Drawer UI]]
- [[_COMMUNITY_Navigation Menu UI|Navigation Menu UI]]
- [[_COMMUNITY_Toggle UI|Toggle UI]]
- [[_COMMUNITY_OTP Input UI|OTP Input UI]]
- [[_COMMUNITY_Alert UI|Alert UI]]
- [[_COMMUNITY_Client Env Validation|Client Env Validation]]

## God Nodes (most connected - your core abstractions)
1. `cn()` - 70 edges
2. `Button` - 20 edges
3. `DocumentItem` - 8 edges
4. `Input` - 8 edges
5. `RAG Assistant` - 8 edges
6. `Client Reference` - 7 edges
7. `ApiSuccessResponse` - 6 edges
8. `authSessionService` - 6 edges
9. `queryClient` - 6 edges
10. `formatBytes()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `NestJS TypeScript Starter` --semantically_similar_to--> `Server Reference`  [INFERRED] [semantically similar]
  server/README.md → project-context/SERVER.MD
- `Provider-Backed OCR Service` --semantically_similar_to--> `Local OCR Service`  [INFERRED] [semantically similar]
  project-context/MASTER_PROJECT_REFERENCE.MD → ocr-service/README.md
- `React Root Mount` --conceptually_related_to--> `Client Reference`  [INFERRED]
  client/index.html → project-context/CLIENT.MD
- `Operational and Observability Gaps` --conceptually_related_to--> `Project Development Rules`  [INFERRED]
  project-context/RAG_SYSTEM_AUDIT_REPORT.md → AGENTS.md
- `Generation Logging and Tests` --conceptually_related_to--> `Production RAG Rules`  [INFERRED]
  project-context/RAG_BACKEND_TASKS.MD → AGENTS.md

## Hyperedges (group relationships)
- **RAG Retrieval Grounding Contract** — agents_production_rag_rules, master_hybrid_retrieval, master_userid_vector_isolation, rag_integration_grounding_feedback_phase [EXTRACTED 1.00]
- **OCR Provider Flow** — master_ocr_provider_service, ocr_readme_local_ocr_service, ocr_readme_ocr_endpoint, ocr_requirements_paddleocr [EXTRACTED 1.00]
- **Frontend RAG Feedback Flow** — client_reference_sse_metadata, rag_frontend_chat_answers, rag_frontend_feedback_controls, rag_integration_grounding_feedback_phase [INFERRED 0.86]

## Communities (33 total, 0 thin omitted)

### Community 0 - "Chat Message UI"
Cohesion: 0.05
Nodes (54): ChatDocumentsSheet(), Markdown(), getConfidenceClassName(), getConfidenceLabel(), MessageRow(), MessageRowProps, useRagFeedbackMutation(), ApiConfig (+46 more)

### Community 1 - "App Shell Navigation"
Cohesion: 0.05
Nodes (49): AppHeader(), TITLES, AppSidebar(), items, ThemeToggle(), useLogoutMutation(), useTheme(), getInitials() (+41 more)

### Community 2 - "Chat Document Selector"
Cohesion: 0.07
Nodes (33): ChatDocumentSelector(), ChatDocumentSelectorProps, DocumentSearchProps, DocumentSelectorContentProps, DocumentSelectorFooter(), DocumentSelectorFooterProps, DocumentSelectorRow(), DocumentSelectorRowProps (+25 more)

### Community 3 - "Project Documentation"
Cohesion: 0.05
Nodes (52): Graphify Knowledge Graph, Production RAG Rules, Project Development Rules, RAG Assistant HTML Entry, React Root Mount, Theme Bootstrap Script, Client Reference, Chat UI (+44 more)

### Community 4 - "Document Upload UI"
Cohesion: 0.07
Nodes (26): acceptedExtensions, Pending, PendingStatus, UploadDialog(), FileUploadConfig, DocumentsContentProps, DocumentsEmptyState(), DocumentsErrorState() (+18 more)

### Community 5 - "Client App Bootstrap"
Cohesion: 0.07
Nodes (24): Theme, ThemeContext, ThemeContextValue, ThemeProvider(), AppConfig, AuthGuard(), AuthGuardProps, GuestGuard() (+16 more)

### Community 6 - "Auth UI"
Cohesion: 0.09
Nodes (24): useLoginMutation(), useRegisterMutation(), Logo(), AuthLayout(), LoginPage(), RegisterPage(), authService, FormControl (+16 more)

### Community 7 - "Document Filters UI"
Cohesion: 0.09
Nodes (22): DocumentsFilters(), DocumentsFiltersProps, Avatar, AvatarFallback, AvatarImage, Card, CardContent, CardDescription (+14 more)

### Community 8 - "Documents Table"
Cohesion: 0.13
Nodes (20): DocumentsTableProps, ChatSummary, DocStatus, DocType, Document, Message, mockChats, mockDocuments (+12 more)

### Community 9 - "Document Badges Sheet"
Cohesion: 0.12
Nodes (19): ChatDocumentsSheetProps, DocumentFileIcon(), DocumentFileIconProps, getDocumentFileIcon(), getDocumentFileIconTone(), DocumentStatusBadge(), DocumentStatusBadgeProps, DocumentStatus (+11 more)

### Community 10 - "Shared Button UI"
Cohesion: 0.2
Nodes (15): cn(), ButtonProps, buttonVariants, Calendar(), CalendarDayButton(), Pagination(), PaginationContent, PaginationEllipsis() (+7 more)

### Community 11 - "Chat Conversation UI"
Cohesion: 0.16
Nodes (10): ChatComposer(), ChatComposerProps, ChatMessagesAreaProps, EmptyChatState(), EmptyChatStateProps, ResolvedChatViewProps, ThinkingRow(), chatPrompts (+2 more)

### Community 12 - "Shared Primitive UI"
Cohesion: 0.12
Nodes (10): AccordionContent, AccordionItem, AccordionTrigger, HoverCardContent, PopoverContent, RadioGroup, RadioGroupItem, ScrollArea (+2 more)

### Community 13 - "Menubar UI"
Cohesion: 0.12
Nodes (11): Menubar, MenubarCheckboxItem, MenubarContent, MenubarItem, MenubarLabel, MenubarRadioItem, MenubarSeparator, MenubarShortcut() (+3 more)

### Community 14 - "Carousel UI"
Cohesion: 0.14
Nodes (12): Carousel, CarouselApi, CarouselContent, CarouselContext, CarouselContextProps, CarouselItem, CarouselNext, CarouselOptions (+4 more)

### Community 15 - "OCR Service"
Cohesion: 0.29
Nodes (11): BaseModel, BoundingBox, calculate_average_confidence(), create_bounding_box(), extract_ocr(), get_ocr_engine(), normalize_result(), OcrBlock (+3 more)

### Community 16 - "Chart UI"
Cohesion: 0.18
Nodes (7): ChartConfig, ChartContainer, ChartContext, ChartContextProps, ChartLegendContent, ChartTooltipContent, THEMES

### Community 17 - "Context Menu UI"
Cohesion: 0.2
Nodes (9): ContextMenuCheckboxItem, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuRadioItem, ContextMenuSeparator, ContextMenuShortcut(), ContextMenuSubContent (+1 more)

### Community 18 - "Alert Dialog UI"
Cohesion: 0.22
Nodes (8): AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter(), AlertDialogHeader(), AlertDialogOverlay, AlertDialogTitle

### Community 19 - "Breadcrumb UI"
Cohesion: 0.25
Nodes (7): Breadcrumb, BreadcrumbEllipsis(), BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator()

### Community 20 - "Drawer UI"
Cohesion: 0.25
Nodes (6): DrawerContent, DrawerDescription, DrawerFooter(), DrawerHeader(), DrawerOverlay, DrawerTitle

### Community 21 - "Navigation Menu UI"
Cohesion: 0.25
Nodes (7): NavigationMenu, NavigationMenuContent, NavigationMenuIndicator, NavigationMenuList, NavigationMenuTrigger, navigationMenuTriggerStyle, NavigationMenuViewport

### Community 22 - "Toggle UI"
Cohesion: 0.33
Nodes (5): ToggleGroup, ToggleGroupContext, ToggleGroupItem, Toggle, toggleVariants

### Community 23 - "OTP Input UI"
Cohesion: 0.4
Nodes (4): InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot

### Community 24 - "Alert UI"
Cohesion: 0.4
Nodes (4): Alert, AlertDescription, AlertTitle, alertVariants

### Community 25 - "Client Env Validation"
Cohesion: 0.4
Nodes (4): clientEnvSchema, env, result, urlString

## Knowledge Gaps
- **210 isolated node(s):** `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `ChatPage` (+205 more)
  These have ≤1 connection - possible missing edges or undocumented components.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `cn()` connect `Shared Button UI` to `App Shell Navigation`, `Chat Document Selector`, `Document Upload UI`, `Auth UI`, `Document Filters UI`, `Documents Table`, `Document Badges Sheet`, `Chat Conversation UI`, `Shared Primitive UI`, `Menubar UI`, `Carousel UI`, `Chart UI`, `Context Menu UI`, `Alert Dialog UI`, `Breadcrumb UI`, `Drawer UI`, `Navigation Menu UI`, `Toggle UI`, `OTP Input UI`, `Alert UI`?**
  _High betweenness centrality (0.228) - this node is a cross-community bridge._
- **Why does `Button` connect `Chat Document Selector` to `Chat Message UI`, `App Shell Navigation`, `Document Upload UI`, `Auth UI`, `Document Filters UI`, `Documents Table`, `Document Badges Sheet`, `Shared Button UI`, `Chat Conversation UI`, `Carousel UI`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Why does `authSessionService` connect `Client App Bootstrap` to `Chat Message UI`, `App Shell Navigation`, `Auth UI`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **What connects `LoginPage`, `RegisterPage`, `ForgotPasswordPage` to the rest of the system?**
  _210 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chat Message UI` be split into smaller, more focused modules?**
  _Cohesion score 0.05 - nodes in this community are weakly interconnected._
- **Should `App Shell Navigation` be split into smaller, more focused modules?**
  _Cohesion score 0.05 - nodes in this community are weakly interconnected._
- **Should `Chat Document Selector` be split into smaller, more focused modules?**
  _Cohesion score 0.07 - nodes in this community are weakly interconnected._