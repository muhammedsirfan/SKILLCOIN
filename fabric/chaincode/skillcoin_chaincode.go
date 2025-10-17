package main

import (
	"encoding/json"
	"fmt"
	"time"

	"github.com/hyperledger/fabric-contract-api-go/contractapi"
)

// SkillCoinChaincode provides functions for managing skill records
type SkillCoinChaincode struct {
	contractapi.Contract
}

// CourseCompletion represents a completed course record
type CourseCompletion struct {
	ID              string    `json:"id"`
	StudentID       string    `json:"studentId"`
	StudentWallet   string    `json:"studentWallet"`
	CourseName      string    `json:"courseName"`
	SkillName       string    `json:"skillName"`
	Level           string    `json:"level"`
	InstitutionID   string    `json:"institutionId"`
	CompletionDate  time.Time `json:"completionDate"`
	Grade           string    `json:"grade"`
	Verified        bool      `json:"verified"`
	EthereumTxHash  string    `json:"ethereumTxHash"`
	BadgeTokenID    string    `json:"badgeTokenId"`
}

// StudentProgress tracks ongoing course progress
type StudentProgress struct {
	ID            string            `json:"id"`
	StudentID     string            `json:"studentId"`
	CourseID      string            `json:"courseId"`
	Progress      int               `json:"progress"`
	Milestones    map[string]bool   `json:"milestones"`
	LastUpdated   time.Time         `json:"lastUpdated"`
}

// Institution represents an educational institution
type Institution struct {
	ID              string    `json:"id"`
	Name            string    `json:"name"`
	EthereumAddress string    `json:"ethereumAddress"`
	Authorized      bool      `json:"authorized"`
	JoinedDate      time.Time `json:"joinedDate"`
}

// InitLedger initializes the chaincode
func (s *SkillCoinChaincode) InitLedger(ctx contractapi.TransactionContextInterface) error {
	fmt.Println("SkillCoin Chaincode Initialized")
	return nil
}

// RegisterInstitution registers a new educational institution
func (s *SkillCoinChaincode) RegisterInstitution(
	ctx contractapi.TransactionContextInterface,
	id string,
	name string,
	ethereumAddress string,
) error {
	exists, err := s.InstitutionExists(ctx, id)
	if err != nil {
		return err
	}
	if exists {
		return fmt.Errorf("institution %s already exists", id)
	}

	institution := Institution{
		ID:              id,
		Name:            name,
		EthereumAddress: ethereumAddress,
		Authorized:      true,
		JoinedDate:      time.Now(),
	}

	institutionJSON, err := json.Marshal(institution)
	if err != nil {
		return err
	}

	return ctx.GetStub().PutState(id, institutionJSON)
}

// RecordCourseProgress records student progress in a course
func (s *SkillCoinChaincode) RecordCourseProgress(
	ctx contractapi.TransactionContextInterface,
	studentID string,
	courseID string,
	progress int,
	milestoneKey string,
) error {
	progressID := fmt.Sprintf("PROGRESS_%s_%s", studentID, courseID)
	
	progressJSON, err := ctx.GetStub().GetState(progressID)
	var studentProgress StudentProgress

	if err != nil {
		return err
	}

	if progressJSON == nil {
		// Create new progress record
		studentProgress = StudentProgress{
			ID:          progressID,
			StudentID:   studentID,
			CourseID:    courseID,
			Progress:    progress,
			Milestones:  make(map[string]bool),
			LastUpdated: time.Now(),
		}
	} else {
		// Update existing progress
		err = json.Unmarshal(progressJSON, &studentProgress)
		if err != nil {
			return err
		}
		studentProgress.Progress = progress
		studentProgress.LastUpdated = time.Now()
	}

	// Mark milestone as completed if provided
	if milestoneKey != "" {
		studentProgress.Milestones[milestoneKey] = true
	}

	updatedJSON, err := json.Marshal(studentProgress)
	if err != nil {
		return err
	}

	return ctx.GetStub().PutState(progressID, updatedJSON)
}

// RecordCourseCompletion records a completed course and triggers badge issuance
func (s *SkillCoinChaincode) RecordCourseCompletion(
	ctx contractapi.TransactionContextInterface,
	completionID string,
	studentID string,
	studentWallet string,
	courseName string,
	skillName string,
	level string,
	institutionID string,
	grade string,
) error {
	exists, err := s.CompletionExists(ctx, completionID)
	if err != nil {
		return err
	}
	if exists {
		return fmt.Errorf("completion record %s already exists", completionID)
	}

	// Verify institution is authorized
	institution, err := s.GetInstitution(ctx, institutionID)
	if err != nil {
		return err
	}
	if !institution.Authorized {
		return fmt.Errorf("institution %s is not authorized", institutionID)
	}

	completion := CourseCompletion{
		ID:             completionID,
		StudentID:      studentID,
		StudentWallet:  studentWallet,
		CourseName:     courseName,
		SkillName:      skillName,
		Level:          level,
		InstitutionID:  institutionID,
		CompletionDate: time.Now(),
		Grade:          grade,
		Verified:       false,
		EthereumTxHash: "",
		BadgeTokenID:   "",
	}

	completionJSON, err := json.Marshal(completion)
	if err != nil {
		return err
	}

	err = ctx.GetStub().PutState(completionID, completionJSON)
	if err != nil {
		return err
	}

	// Emit event for Ethereum bridge to pick up
	eventPayload, _ := json.Marshal(map[string]string{
		"completionId":  completionID,
		"studentWallet": studentWallet,
		"skillName":     skillName,
		"level":         level,
		"institutionId": institutionID,
	})
	
	return ctx.GetStub().SetEvent("CourseCompleted", eventPayload)
}

// UpdateCompletionWithBadge updates the completion record with Ethereum badge info
func (s *SkillCoinChaincode) UpdateCompletionWithBadge(
	ctx contractapi.TransactionContextInterface,
	completionID string,
	ethereumTxHash string,
	badgeTokenID string,
) error {
	completionJSON, err := ctx.GetStub().GetState(completionID)
	if err != nil {
		return err
	}
	if completionJSON == nil {
		return fmt.Errorf("completion %s does not exist", completionID)
	}

	var completion CourseCompletion
	err = json.Unmarshal(completionJSON, &completion)
	if err != nil {
		return err
	}

	completion.EthereumTxHash = ethereumTxHash
	completion.BadgeTokenID = badgeTokenID
	completion.Verified = true

	updatedJSON, err := json.Marshal(completion)
	if err != nil {
		return err
	}

	return ctx.GetStub().PutState(completionID, updatedJSON)
}

// GetCourseCompletion retrieves a course completion record
func (s *SkillCoinChaincode) GetCourseCompletion(
	ctx contractapi.TransactionContextInterface,
	completionID string,
) (*CourseCompletion, error) {
	completionJSON, err := ctx.GetStub().GetState(completionID)
	if err != nil {
		return nil, fmt.Errorf("failed to read from world state: %v", err)
	}
	if completionJSON == nil {
		return nil, fmt.Errorf("completion %s does not exist", completionID)
	}

	var completion CourseCompletion
	err = json.Unmarshal(completionJSON, &completion)
	if err != nil {
		return nil, err
	}

	return &completion, nil
}

// GetStudentCompletions retrieves all completions for a student
func (s *SkillCoinChaincode) GetStudentCompletions(
	ctx contractapi.TransactionContextInterface,
	studentID string,
) ([]*CourseCompletion, error) {
	queryString := fmt.Sprintf(`{"selector":{"studentId":"%s"}}`, studentID)
	return s.getQueryResultForQueryString(ctx, queryString)
}

// GetStudentProgress retrieves progress for a specific course
func (s *SkillCoinChaincode) GetStudentProgress(
	ctx contractapi.TransactionContextInterface,
	studentID string,
	courseID string,
) (*StudentProgress, error) {
	progressID := fmt.Sprintf("PROGRESS_%s_%s", studentID, courseID)
	progressJSON, err := ctx.GetStub().GetState(progressID)
	
	if err != nil {
		return nil, fmt.Errorf("failed to read from world state: %v", err)
	}
	if progressJSON == nil {
		return nil, fmt.Errorf("progress record does not exist")
	}

	var progress StudentProgress
	err = json.Unmarshal(progressJSON, &progress)
	if err != nil {
		return nil, err
	}

	return &progress, nil
}

// GetInstitution retrieves an institution record
func (s *SkillCoinChaincode) GetInstitution(
	ctx contractapi.TransactionContextInterface,
	institutionID string,
) (*Institution, error) {
	institutionJSON, err := ctx.GetStub().GetState(institutionID)
	if err != nil {
		return nil, fmt.Errorf("failed to read from world state: %v", err)
	}
	if institutionJSON == nil {
		return nil, fmt.Errorf("institution %s does not exist", institutionID)
	}

	var institution Institution
	err = json.Unmarshal(institutionJSON, &institution)
	if err != nil {
		return nil, err
	}

	return &institution, nil
}

// Helper functions
func (s *SkillCoinChaincode) CompletionExists(
	ctx contractapi.TransactionContextInterface,
	completionID string,
) (bool, error) {
	completionJSON, err := ctx.GetStub().GetState(completionID)
	if err != nil {
		return false, fmt.Errorf("failed to read from world state: %v", err)
	}

	return completionJSON != nil, nil
}

func (s *SkillCoinChaincode) InstitutionExists(
	ctx contractapi.TransactionContextInterface,
	institutionID string,
) (bool, error) {
	institutionJSON, err := ctx.GetStub().GetState(institutionID)
	if err != nil {
		return false, fmt.Errorf("failed to read from world state: %v", err)
	}

	return institutionJSON != nil, nil
}

func (s *SkillCoinChaincode) getQueryResultForQueryString(
	ctx contractapi.TransactionContextInterface,
	queryString string,
) ([]*CourseCompletion, error) {
	resultsIterator, err := ctx.GetStub().GetQueryResult(queryString)
	if err != nil {
		return nil, err
	}
	defer resultsIterator.Close()

	var completions []*CourseCompletion
	for resultsIterator.HasNext() {
		queryResponse, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		var completion CourseCompletion
		err = json.Unmarshal(queryResponse.Value, &completion)
		if err != nil {
			return nil, err
		}
		completions = append(completions, &completion)
	}

	return completions, nil
}

func main() {
	chaincode, err := contractapi.NewChaincode(&SkillCoinChaincode{})
	if err != nil {
		fmt.Printf("Error creating SkillCoin chaincode: %v", err)
		return
	}

	if err := chaincode.Start(); err != nil {
		fmt.Printf("Error starting SkillCoin chaincode: %v", err)
	}
}